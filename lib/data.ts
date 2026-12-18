import type { SupabaseClient } from "@supabase/supabase-js";
import { FALLBACK_SETTINGS } from "@/lib/constants";
import { createServiceRoleClient } from "@/lib/supabase/admin";
import type { AuditLog, Deposit, DepositStatus, DepositType, Profile, ProfileUpdateRequest, ProfileUpdateStatus, Setting, ShareIncrease, ShareIncreaseStatus } from "@/lib/types";
import { monthNow, toNumber } from "@/lib/utils";

type DbClient = SupabaseClient;

export type DepositFilters = {
  month?: string;
  year?: string;
  memberId?: string;
  status?: DepositStatus;
  depositType?: DepositType;
  limit?: number;
};

export async function getSettings(client: DbClient): Promise<Setting> {
  const { data } = await client
    .from("settings")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) {
    return FALLBACK_SETTINGS;
  }

  return normalizeSetting(data as Record<string, unknown>);
}

export async function listMembers(client: DbClient): Promise<Profile[]> {
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .order("full_name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => normalizeProfile(row as Record<string, unknown>));
}

export async function listDeposits(client: DbClient, filters: DepositFilters = {}): Promise<Deposit[]> {
  let query = client
    .from("deposits")
    .select("*")
    .order("deposit_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (filters.month) {
    query = query.eq("deposit_month", filters.month);
  }

  if (filters.year) {
    query = query.gte("deposit_month", `${filters.year}-01`).lte("deposit_month", `${filters.year}-12`);
  }

  if (filters.memberId) {
    query = query.eq("member_id", filters.memberId);
  }

  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  if (filters.depositType) {
    query = query.eq("deposit_type", filters.depositType);
  }

  if (filters.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => normalizeDeposit(row as Record<string, unknown>));
}

export async function getDepositById(client: DbClient, id: string) {
  const { data, error } = await client.from("deposits").select("*").eq("id", id).maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? normalizeDeposit(data as Record<string, unknown>) : null;
}

export async function getDepositForMemberMonth(
  client: DbClient,
  memberId: string,
  month: string,
  options: { excludeId?: string } = {}
) {
  let query = client
    .from("deposits")
    .select("*")
    .eq("member_id", memberId)
    .eq("deposit_month", month)
    .eq("deposit_type", "MONTHLY")
    .limit(1);

  if (options.excludeId) {
    query = query.neq("id", options.excludeId);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? normalizeDeposit(data as Record<string, unknown>) : null;
}

export async function listAuditLogs(client: DbClient, limit = 100): Promise<AuditLog[]> {
  const { data, error } = await client
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => normalizeAuditLog(row as Record<string, unknown>));
}

export type OnTimeRankEntry = {
  rank: number;
  memberId: string;
  fullName: string;
  onTimeCount: number;
  totalApprovedMonthly: number;
  onTimeRate: number;
};

export type ActiveMemberSummary = {
  id: string;
  full_name: string;
  assigned_shares: number;
};

export async function listActiveMemberSummaries(): Promise<ActiveMemberSummary[]> {
  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id,full_name,assigned_shares")
    .eq("is_active", true);

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: String(row.id),
    full_name: String(row.full_name),
    assigned_shares: toNumber(row.assigned_shares)
  }));
}

export function computeTopOnTimeDepositors(
  deposits: Deposit[],
  activeMembers: ActiveMemberSummary[],
  limit = 3
): OnTimeRankEntry[] {
  const activeNames = new Map<string, string>(
    activeMembers
      .filter((member) => member.assigned_shares > 0)
      .map((member) => [member.id, member.full_name])
  );

  const stats = new Map<
    string,
    { fullName: string; onTimeCount: number; totalApprovedMonthly: number; daySum: number }
  >();

  for (const deposit of deposits) {
    if (deposit.status !== "APPROVED" || deposit.deposit_type !== "MONTHLY") {
      continue;
    }

    const fullName = activeNames.get(deposit.member_id);

    if (!fullName) {
      continue;
    }

    const entry = stats.get(deposit.member_id) ?? {
      fullName,
      onTimeCount: 0,
      totalApprovedMonthly: 0,
      daySum: 0
    };

    entry.totalApprovedMonthly += 1;

    const depositDateMonth = deposit.deposit_date.slice(0, 7);
    const depositDay = Number(deposit.deposit_date.slice(8, 10));
    entry.daySum += Number.isFinite(depositDay) ? depositDay : 31;

    if (depositDateMonth === deposit.deposit_month && depositDay >= 1 && depositDay <= 15) {
      entry.onTimeCount += 1;
    }

    stats.set(deposit.member_id, entry);
  }

  return Array.from(stats.entries())
    .filter(([, entry]) => entry.onTimeCount > 0)
    .map(([memberId, entry]) => ({
      memberId,
      fullName: entry.fullName,
      onTimeCount: entry.onTimeCount,
      totalApprovedMonthly: entry.totalApprovedMonthly,
      onTimeRate: entry.onTimeCount / entry.totalApprovedMonthly,
      avgDay: entry.daySum / entry.totalApprovedMonthly
    }))
    .sort((a, b) => {
      if (b.onTimeRate !== a.onTimeRate) {
        return b.onTimeRate - a.onTimeRate;
      }
      if (b.onTimeCount !== a.onTimeCount) {
        return b.onTimeCount - a.onTimeCount;
      }
      if (a.avgDay !== b.avgDay) {
        return a.avgDay - b.avgDay;
      }
      return a.fullName.localeCompare(b.fullName);
    })
    .slice(0, limit)
    .map((entry, index) => ({
      rank: index + 1,
      memberId: entry.memberId,
      fullName: entry.fullName,
      onTimeCount: entry.onTimeCount,
      totalApprovedMonthly: entry.totalApprovedMonthly,
      onTimeRate: entry.onTimeRate
    }));
}

export async function getTopOnTimeDepositors(deposits: Deposit[], limit = 3): Promise<OnTimeRankEntry[]> {
  const activeMembers = await listActiveMemberSummaries();
  return computeTopOnTimeDepositors(deposits, activeMembers, limit);
}

export async function getTotalActiveShares(): Promise<number> {
  const activeMembers = await listActiveMemberSummaries();
  return activeMembers.reduce((total, member) => total + member.assigned_shares, 0);
}

export function expectedMonthlyDeposit(profile: Pick<Profile, "assigned_shares">, settings: Setting) {
  return profile.assigned_shares * settings.share_price;
}

export function approvedTotal(deposits: Deposit[]) {
  return deposits
    .filter((deposit) => deposit.status === "APPROVED")
    .reduce((total, deposit) => total + deposit.amount, 0);
}

export function pendingTotal(deposits: Deposit[]) {
  return deposits
    .filter((deposit) => deposit.status === "PENDING")
    .reduce((total, deposit) => total + deposit.amount, 0);
}

export function isProfileComplete(profile: Pick<Profile, "phone" | "address" | "nominee_name" | "nominee_phone" | "nominee_nid">) {
  return Boolean(
    profile.phone?.trim() &&
      profile.address?.trim() &&
      profile.nominee_name?.trim() &&
      profile.nominee_phone?.trim() &&
      profile.nominee_nid?.trim()
  );
}

export async function listProfileUpdateRequests(
  client: DbClient,
  filters: { memberId?: string; status?: ProfileUpdateStatus } = {}
): Promise<ProfileUpdateRequest[]> {
  let query = client
    .from("profile_update_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters.memberId) {
    query = query.eq("member_id", filters.memberId);
  }

  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => normalizeProfileUpdateRequest(row as Record<string, unknown>));
}

export function normalizeProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    email: String(row.email),
    full_name: String(row.full_name),
    role: row.role === "ADMIN" ? "ADMIN" : "MEMBER",
    assigned_shares: toNumber(row.assigned_shares),
    is_active: Boolean(row.is_active),
    must_change_password: Boolean(row.must_change_password),
    phone: row.phone ? String(row.phone) : null,
    address: row.address ? String(row.address) : null,
    nominee_name: row.nominee_name ? String(row.nominee_name) : null,
    nominee_phone: row.nominee_phone ? String(row.nominee_phone) : null,
    nominee_nid: row.nominee_nid ? String(row.nominee_nid) : null,
    nominee_relation: row.nominee_relation ? String(row.nominee_relation) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}

export function normalizeProfileUpdateRequest(row: Record<string, unknown>): ProfileUpdateRequest {
  const status: ProfileUpdateStatus =
    row.status === "APPROVED" || row.status === "REJECTED" ? row.status : "PENDING";

  return {
    id: String(row.id),
    member_id: String(row.member_id),
    phone: String(row.phone),
    address: String(row.address),
    nominee_name: String(row.nominee_name),
    nominee_phone: String(row.nominee_phone),
    nominee_nid: String(row.nominee_nid),
    nominee_relation: row.nominee_relation ? String(row.nominee_relation) : null,
    status,
    reviewed_by: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}

export function normalizeSetting(row: Record<string, unknown>): Setting {
  return {
    id: String(row.id),
    share_price: toNumber(row.share_price),
    currency: String(row.currency),
    goal_amount: toNumber(row.goal_amount),
    updated_by: row.updated_by ? String(row.updated_by) : null,
    updated_at: String(row.updated_at)
  };
}

export async function listShareIncreases(
  client: DbClient,
  filters: { memberId?: string; status?: ShareIncreaseStatus } = {}
): Promise<ShareIncrease[]> {
  let query = client
    .from("share_increases")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters.memberId) {
    query = query.eq("member_id", filters.memberId);
  }

  if (filters.status) {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => normalizeShareIncrease(row as Record<string, unknown>));
}

export async function getShareIncreaseById(client: DbClient, id: string): Promise<ShareIncrease | null> {
  const { data, error } = await client.from("share_increases").select("*").eq("id", id).maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? normalizeShareIncrease(data as Record<string, unknown>) : null;
}

export async function calculatePerShareCatchupBaseline(
  client: DbClient,
  memberId: string,
  currentMonth = monthNow()
): Promise<number> {
  const { data, error } = await client
    .from("deposits")
    .select("member_id,deposit_month,share_price_snapshot")
    .eq("status", "APPROVED")
    .eq("deposit_type", "MONTHLY");

  if (error) {
    throw new Error(error.message);
  }

  const rows = data ?? [];
  const monthPrice = new Map<string, number>();
  let memberPaidCurrentMonth = false;

  for (const row of rows) {
    const month = String(row.deposit_month);
    const price = toNumber(row.share_price_snapshot);
    const existing = monthPrice.get(month) ?? 0;

    if (price > existing) {
      monthPrice.set(month, price);
    }

    if (String(row.member_id) === memberId && month === currentMonth) {
      memberPaidCurrentMonth = true;
    }
  }

  let total = 0;

  for (const [month, price] of monthPrice.entries()) {
    if (month < currentMonth || (month === currentMonth && memberPaidCurrentMonth)) {
      total += price;
    }
  }

  return total;
}

export function normalizeDeposit(row: Record<string, unknown>): Deposit {
  const status = row.status === "APPROVED" || row.status === "REJECTED" ? row.status : "PENDING";
  const depositType: DepositType = row.deposit_type === "EXTRA" ? "EXTRA" : "MONTHLY";

  return {
    id: String(row.id),
    member_id: String(row.member_id),
    deposit_month: String(row.deposit_month),
    deposit_date: String(row.deposit_date),
    deposit_type: depositType,
    share_increase_id: row.share_increase_id ? String(row.share_increase_id) : null,
    share_count_snapshot: toNumber(row.share_count_snapshot),
    share_price_snapshot: toNumber(row.share_price_snapshot),
    amount: toNumber(row.amount),
    status,
    note: row.note ? String(row.note) : null,
    receipt_path: row.receipt_path ? String(row.receipt_path) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    updated_by: row.updated_by ? String(row.updated_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}

export function normalizeShareIncrease(row: Record<string, unknown>): ShareIncrease {
  const status: ShareIncreaseStatus =
    row.status === "COMPLETED" || row.status === "CANCELLED" ? row.status : "AWAITING_DEPOSIT";

  return {
    id: String(row.id),
    member_id: String(row.member_id),
    previous_shares: toNumber(row.previous_shares),
    added_shares: toNumber(row.added_shares),
    new_shares: toNumber(row.new_shares),
    per_share_baseline: toNumber(row.per_share_baseline),
    required_amount: toNumber(row.required_amount),
    status,
    created_by: row.created_by ? String(row.created_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}

export function normalizeAuditLog(row: Record<string, unknown>): AuditLog {
  return {
    id: String(row.id),
    action: String(row.action),
    table_name: String(row.table_name),
    record_id: row.record_id ? String(row.record_id) : null,
    old_value: (row.old_value as Record<string, unknown> | null) ?? null,
    new_value: (row.new_value as Record<string, unknown> | null) ?? null,
    performed_by: row.performed_by ? String(row.performed_by) : null,
    created_at: String(row.created_at)
  };
}

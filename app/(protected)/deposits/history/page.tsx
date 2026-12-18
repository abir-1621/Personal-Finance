import Link from "next/link";
import { Check, ExternalLink, ImageIcon, Pencil, PiggyBank, Trash2, X } from "lucide-react";
import { deleteDepositAction, setDepositStatusAction } from "@/app/actions/deposits";
import { FormPendingSync } from "@/components/action-loading-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { getSettings, listDeposits, listMembers } from "@/lib/data";
import { formatCurrency, formatDate, formatMonth } from "@/lib/format";
import { getReceiptUrlMap } from "@/lib/receipts";
import { requireUser } from "@/lib/auth";
import type { Deposit } from "@/lib/types";

type HistoryPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DepositHistoryPage({ searchParams }: HistoryPageProps) {
  const params = (await searchParams) ?? {};
  const year = yearParam(params.year);
  const memberId = stringParam(params.member);
  const { supabase, profile } = await requireUser();
  const settings = await getSettings(supabase);
  const members = profile.role === "ADMIN" ? await listMembers(supabase) : [profile];
  const filters = {
    year,
    memberId: profile.role === "ADMIN" && memberId ? memberId : undefined
  };
  const deposits = await listDeposits(supabase, filters);
  const receiptUrls = await getReceiptUrlMap(supabase, deposits);
  const nameForMember = (id: string) => members.find((member) => member.id === id)?.full_name ?? (id === profile.id ? profile.full_name : "Friend");
  const returnTo = `/deposits/history${queryString({ year, member: profile.role === "ADMIN" ? memberId : "" })}`;

  return (
    <>
      <PageHeader
        title="Deposit history"
        description="Review monthly deposits for the selected year."
        action={
          <Link href="/deposits/add" className="btn-primary">
            Add deposit
          </Link>
        }
      />
      <form className="panel mb-5 grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto]">
        <label className="space-y-2">
          <span className="form-label">Year</span>
          <input className="form-input" name="year" type="number" min="2000" max="2100" step="1" defaultValue={year} />
        </label>
        {profile.role === "ADMIN" ? (
          <label className="space-y-2">
            <span className="form-label">Member</span>
            <select className="form-input" name="member" defaultValue={memberId}>
              <option value="">All members</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="flex items-end gap-2">
          <button className="btn-secondary" type="submit">
            Filter
          </button>
          <Link href="/deposits/history" className="btn-secondary">
            Reset
          </Link>
        </div>
      </form>
      {deposits.length ? (
        <DepositsHistoryTable
          deposits={deposits}
          currency={settings.currency}
          nameForMember={nameForMember}
          isAdmin={profile.role === "ADMIN"}
          currentProfileId={profile.id}
          returnTo={returnTo}
          receiptUrls={receiptUrls}
        />
      ) : (
        <EmptyState icon={PiggyBank} title="No deposits found" description="Try another filter or add a new deposit." />
      )}
    </>
  );
}

function DepositsHistoryTable({
  deposits,
  currency,
  nameForMember,
  isAdmin,
  currentProfileId,
  returnTo,
  receiptUrls
}: {
  deposits: Deposit[];
  currency: string;
  nameForMember: (id: string) => string;
  isAdmin: boolean;
  currentProfileId: string;
  returnTo: string;
  receiptUrls: Map<string, string | null>;
}) {
  return (
    <DataTable>
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-normal text-slate-500">
          <tr>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3">Month</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Member</th>
            <th className="px-4 py-3">Shares</th>
            <th className="px-4 py-3">Share price</th>
            <th className="px-4 py-3">Amount</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Receipt</th>
            <th className="px-4 py-3">Note</th>
            <th className="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {deposits.map((deposit) => {
            const canMemberEdit = deposit.member_id === currentProfileId && deposit.status === "PENDING";
            const canAdminAct = isAdmin && deposit.status !== "APPROVED";
            const canEdit = canAdminAct || (!isAdmin && canMemberEdit);
            const editHref = isAdmin ? `/admin/deposits?edit=${deposit.id}` : `/deposits/add?edit=${deposit.id}`;

            return (
              <tr key={deposit.id} className="align-top">
                <td className="px-4 py-3 text-slate-600">{formatDate(deposit.deposit_date)}</td>
                <td className="px-4 py-3 text-slate-600">{formatMonth(deposit.deposit_month)}</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      deposit.deposit_type === "EXTRA"
                        ? "inline-flex rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800"
                        : "inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-600"
                    }
                  >
                    {deposit.deposit_type === "EXTRA" ? "Extra" : "Monthly"}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">{nameForMember(deposit.member_id)}</td>
                <td className="px-4 py-3 text-slate-600">{deposit.share_count_snapshot}</td>
                <td className="px-4 py-3 text-slate-600">{formatCurrency(deposit.share_price_snapshot, currency)}</td>
                <td className="px-4 py-3 text-slate-600">{formatCurrency(deposit.amount, currency)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={deposit.status} />
                </td>
                <td className="px-4 py-3">
                  <ReceiptLink url={receiptUrls.get(deposit.id) ?? null} />
                </td>
                <td className="max-w-xs px-4 py-3 text-slate-600">{deposit.note || "-"}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    {canEdit ? (
                      <Link href={editHref} className="btn-secondary min-h-8 px-2 py-1" title="Edit">
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : (
                      <span className="text-sm text-slate-400">{deposit.status === "APPROVED" ? "Locked" : "-"}</span>
                    )}
                    {canAdminAct ? (
                      <>
                        <StatusForm id={deposit.id} status="APPROVED" returnTo={returnTo} icon="approve" />
                        {deposit.status !== "REJECTED" ? (
                          <StatusForm id={deposit.id} status="REJECTED" returnTo={returnTo} icon="reject" />
                        ) : null}
                        <ConfirmDialog action={deleteDepositAction} message="Delete this deposit? This keeps an audit log entry.">
                          <input type="hidden" name="id" value={deposit.id} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <button className="btn-danger min-h-8 px-2 py-1" type="submit" title="Delete">
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </ConfirmDialog>
                      </>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </DataTable>
  );
}

function ReceiptLink({ url }: { url: string | null }) {
  if (!url) {
    return <span className="text-slate-400">-</span>;
  }

  return (
    <a className="btn-secondary min-h-8 px-2 py-1" href={url} target="_blank" rel="noreferrer" title="Open receipt">
      <ImageIcon className="h-4 w-4" aria-hidden="true" />
      <ExternalLink className="h-3 w-3" aria-hidden="true" />
    </a>
  );
}

function StatusForm({
  id,
  status,
  returnTo,
  icon
}: {
  id: string;
  status: "APPROVED" | "REJECTED";
  returnTo: string;
  icon: "approve" | "reject";
}) {
  const Icon = icon === "approve" ? Check : X;
  return (
    <form action={setDepositStatusAction}>
      <FormPendingSync label={status === "APPROVED" ? "Approving deposit" : "Rejecting deposit"} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="return_to" value={returnTo} />
      <button className="btn-secondary min-h-8 px-2 py-1" type="submit" title={status === "APPROVED" ? "Approve" : "Reject"}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}

function stringParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function yearParam(value: string | string[] | undefined) {
  const raw = stringParam(value);

  if (/^\d{4}$/.test(raw)) {
    return raw;
  }

  return String(new Date().getFullYear());
}

function queryString(params: Record<string, string>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      query.set(key, value);
    }
  });
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

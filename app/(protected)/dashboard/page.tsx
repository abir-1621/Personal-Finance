import Link from "next/link";
import { Banknote, CalendarCheck, CircleDollarSign, Clock3, PiggyBank, Users } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { WhatsAppReminder, type ExtraRemainingItem, type MonthRemainingGroup } from "@/components/whatsapp-reminder";
import {
  approvedTotal,
  getSettings,
  listDeposits,
  listMembers,
  listShareIncreases,
  pendingTotal
} from "@/lib/data";
import { formatCurrency, formatDate, formatMonth } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import type { Deposit, Profile, ShareIncrease } from "@/lib/types";
import { monthNow } from "@/lib/utils";

export default async function DashboardPage() {
  const { supabase, profile } = await requireUser();
  const [settings, deposits] = await Promise.all([getSettings(supabase), listDeposits(supabase)]);

  if (profile.role === "ADMIN") {
    const [members, awaitingIncreases] = await Promise.all([
      listMembers(supabase),
      listShareIncreases(supabase, { status: "AWAITING_DEPOSIT" })
    ]);
    return (
      <AdminDashboard
        profile={profile}
        members={members}
        deposits={deposits}
        awaitingIncreases={awaitingIncreases}
        currency={settings.currency}
        sharePrice={settings.share_price}
      />
    );
  }

  const awaitingIncreases = await listShareIncreases(supabase, {
    memberId: profile.id,
    status: "AWAITING_DEPOSIT"
  });
  const activeExtraIds = new Set(
    deposits
      .filter((deposit) => deposit.member_id === profile.id && deposit.share_increase_id && (deposit.status === "PENDING" || deposit.status === "APPROVED"))
      .map((deposit) => deposit.share_increase_id as string)
  );
  const submittableIncreases = awaitingIncreases.filter((item) => !activeExtraIds.has(item.id));

  return (
    <MemberDashboard
      profile={profile}
      deposits={deposits}
      currency={settings.currency}
      sharePrice={settings.share_price}
      awaitingIncreases={submittableIncreases}
    />
  );
}

function MemberDashboard({
  profile,
  deposits,
  currency,
  sharePrice,
  awaitingIncreases
}: {
  profile: Profile;
  deposits: Deposit[];
  currency: string;
  sharePrice: number;
  awaitingIncreases: ShareIncrease[];
}) {
  const currentMonth = monthNow();
  const ownDeposits = deposits.filter((deposit) => deposit.member_id === profile.id);
  const approvedOwnDeposits = ownDeposits.filter((deposit) => deposit.status === "APPROVED");
  const currentMonthDeposit = ownDeposits.find(
    (deposit) => deposit.deposit_month === currentMonth && deposit.deposit_type === "MONTHLY"
  );
  const groupTotal = approvedTotal(deposits);
  const ownTotal = approvedTotal(ownDeposits);
  const paidHistoricalShares = approvedOwnDeposits.reduce((total, deposit) => total + deposit.share_count_snapshot, 0);
  const expected = profile.assigned_shares * sharePrice;
  const action =
    currentMonthDeposit?.status === "PENDING" ? (
      <Link href={`/deposits/add?edit=${currentMonthDeposit.id}`} className="btn-primary">
        Edit current deposit
      </Link>
    ) : currentMonthDeposit ? (
      <Link href="/deposits/history" className="btn-secondary">
        View history
      </Link>
    ) : (
      <Link href="/deposits/add" className="btn-primary">
        Add deposit
      </Link>
    );

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your shares, deposits, and the group's accumulated savings."
        action={action}
      />
      {awaitingIncreases.length ? (
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-amber-950">Extra share catch-up deposit required</p>
            <p className="mt-1 text-xs text-amber-800">
              {awaitingIncreases
                .map(
                  (item) =>
                    `+${item.added_shares} share(s): ${formatCurrency(item.required_amount, currency)}`
                )
                .join(" · ")}
            </p>
          </div>
          <Link href="/deposits/add#extra-deposit" className="btn-primary shrink-0">
            Submit extra deposit
          </Link>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Assigned shares" value={String(profile.assigned_shares)} caption="Managed by admin" icon={Users} tone="blue" />
        <StatCard title="Expected monthly" value={formatCurrency(expected, currency)} caption="Shares multiplied by current share price" icon={CalendarCheck} tone="teal" />
        <StatCard title="My total deposited" value={formatCurrency(ownTotal, currency)} caption="Approved deposits only" icon={PiggyBank} tone="teal" />
        <StatCard title="Shares paid historically" value={String(paidHistoricalShares)} caption="Sum of approved deposit snapshots" icon={CircleDollarSign} tone="slate" />
        <StatCard
          title="This month"
          value={currentMonthDeposit ? currentMonthDeposit.status[0] + currentMonthDeposit.status.slice(1).toLowerCase() : "Missing"}
          caption={formatMonth(currentMonth)}
          icon={Clock3}
          tone={currentMonthDeposit?.status === "APPROVED" ? "teal" : currentMonthDeposit?.status === "REJECTED" ? "red" : "amber"}
        />
        <StatCard title="Group accumulated" value={formatCurrency(groupTotal, currency)} caption="All approved group deposits" icon={Banknote} tone="blue" />
      </div>
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-950">Recent deposits</h2>
          <Link href="/deposits/history" className="text-sm font-semibold text-teal-700 hover:text-teal-900">
            View history
          </Link>
        </div>
        {ownDeposits.length ? (
          <DepositTable deposits={ownDeposits.slice(0, 8)} currency={currency} nameForMember={() => profile.full_name} />
        ) : (
          <EmptyState icon={PiggyBank} title="No deposits yet" description="Submit a deposit when you are ready for this month." />
        )}
      </section>
    </>
  );
}

function AdminDashboard({
  members,
  deposits,
  awaitingIncreases,
  currency,
  sharePrice
}: {
  profile: Profile;
  members: Profile[];
  deposits: Deposit[];
  awaitingIncreases: ShareIncrease[];
  currency: string;
  sharePrice: number;
}) {
  const currentMonth = monthNow();
  const activeMembers = members.filter((member) => member.is_active);
  const expectedMembers = activeMembers.filter((member) => member.assigned_shares > 0);
  const totalActiveShares = activeMembers.reduce((total, member) => total + member.assigned_shares, 0);
  const totalSavings = approvedTotal(deposits);
  const monthlyExpected = expectedMembers.reduce((total, member) => total + member.assigned_shares * sharePrice, 0);
  const currentMonthDeposits = deposits.filter((deposit) => deposit.deposit_month === currentMonth);
  const collectedThisMonth = approvedTotal(currentMonthDeposits);
  const pendingDeposits = deposits.filter((deposit) => deposit.status === "PENDING");
  const pendingAmount = pendingTotal(deposits);
  const memberNames = new Map(members.map((member) => [member.id, member.full_name]));
  const currentMonthLabel = formatMonth(currentMonth);

  const monthlyDeposits = deposits.filter((deposit) => deposit.deposit_type === "MONTHLY");
  const monthSet = new Set<string>([currentMonth, ...deposits.map((deposit) => deposit.deposit_month)]);
  const sortedMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

  const monthRemainingGroups: MonthRemainingGroup[] = [];
  const monthInventory = sortedMonths.map((month) => {
    const monthLabel = formatMonth(month);
    const monthAllDeposits = deposits.filter((deposit) => deposit.deposit_month === month);
    const monthMonthlyDeposits = monthlyDeposits.filter((deposit) => deposit.deposit_month === month);
    const submittedOrPendingIds = new Set(
      monthMonthlyDeposits
        .filter((deposit) => deposit.status === "APPROVED" || deposit.status === "PENDING")
        .map((deposit) => deposit.member_id)
    );
    const missingForMonth = expectedMembers.filter((member) => !submittedOrPendingIds.has(member.id));
    const monthPendingDeposits = monthAllDeposits.filter((deposit) => deposit.status === "PENDING");

    if (missingForMonth.length) {
      monthRemainingGroups.push({
        month,
        monthLabel,
        members: missingForMonth.map((member) => ({
          name: member.full_name,
          amount: formatCurrency(member.assigned_shares * sharePrice, currency)
        }))
      });
    }

    return {
      month,
      monthLabel,
      collected: approvedTotal(monthAllDeposits),
      pendingAmount: pendingTotal(monthAllDeposits),
      pendingCount: monthPendingDeposits.length,
      submittedCount: expectedMembers.length - missingForMonth.length,
      expectedCount: expectedMembers.length,
      missingMembers: missingForMonth
    };
  });

  const totalRemainingSubmissions = monthRemainingGroups.reduce((total, group) => total + group.members.length, 0);

  const submittedExtraIncreaseIds = new Set(
    deposits
      .filter(
        (deposit) =>
          deposit.share_increase_id &&
          (deposit.status === "APPROVED" || deposit.status === "PENDING")
      )
      .map((deposit) => deposit.share_increase_id as string)
  );
  const extraRemaining: ExtraRemainingItem[] = awaitingIncreases
    .filter((item) => !submittedExtraIncreaseIds.has(item.id))
    .map((item) => ({
      name: memberNames.get(item.member_id) ?? "Member",
      addedShares: item.added_shares,
      amount: formatCurrency(item.required_amount, currency)
    }));

  return (
    <>
      <PageHeader
        title="Admin dashboard"
        description="At-a-glance fund inventory, month-wise collection status, and member contributions."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/deposits" className="btn-secondary">
              Review deposits
            </Link>
            <Link href="/admin/members" className="btn-primary">
              Manage members
            </Link>
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Group savings" value={formatCurrency(totalSavings, currency)} caption="Approved all time" icon={PiggyBank} tone="teal" />
        <StatCard
          title="This month"
          value={`${formatCurrency(collectedThisMonth, currency)} / ${formatCurrency(monthlyExpected, currency)}`}
          caption={`${currentMonthLabel} collected vs expected`}
          icon={CalendarCheck}
          tone="blue"
        />
        <StatCard
          title="Pending approval"
          value={`${pendingDeposits.length} (${formatCurrency(pendingAmount, currency)})`}
          caption="Awaiting admin review"
          icon={Clock3}
          tone={pendingDeposits.length ? "amber" : "slate"}
        />
        <StatCard
          title="Active inventory"
          value={`${activeMembers.length} members · ${totalActiveShares} shares`}
          caption={
            totalRemainingSubmissions
              ? `${totalRemainingSubmissions} remaining across ${monthRemainingGroups.length} month(s)`
              : "All recorded months submitted"
          }
          icon={Users}
          tone={totalRemainingSubmissions ? "amber" : "teal"}
        />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-950">Month-wise inventory &amp; remaining members</h2>
            <p className="text-xs text-slate-500">
              Collection totals and member names still remaining per month (approved and pending submissions are excluded).
            </p>
          </div>
          <WhatsAppReminder monthGroups={monthRemainingGroups} extraRemaining={extraRemaining} />
        </div>
        <DataTable>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-normal text-slate-500">
              <tr>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">Collected</th>
                <th className="px-4 py-3">Pending</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Remaining members</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthInventory.map((row) => (
                <tr key={row.month} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link
                      href={`/admin/deposits?month=${row.month}`}
                      className="font-semibold text-teal-800 hover:text-teal-950 hover:underline"
                    >
                      {row.monthLabel}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                    {formatCurrency(row.collected, currency)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {row.pendingCount ? `${formatCurrency(row.pendingAmount, currency)} (${row.pendingCount})` : "-"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {row.submittedCount} / {row.expectedCount}
                  </td>
                  <td className="px-4 py-3">
                    {row.missingMembers.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {row.missingMembers.map((member) => (
                          <span
                            key={`${row.month}-${member.id}`}
                            className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900"
                          >
                            {member.full_name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        All submitted
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTable>
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-950">Member-wise contribution</h2>
          <DataTable>
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-normal text-slate-500">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Shares</th>
                  <th className="px-4 py-3">Expected</th>
                  <th className="px-4 py-3">Deposited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const memberDeposits = deposits.filter((deposit) => deposit.member_id === member.id);
                  return (
                    <tr key={member.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{memberNames.get(member.id)}</td>
                      <td className="px-4 py-3 text-slate-600">{member.assigned_shares}</td>
                      <td className="px-4 py-3 text-slate-600">{formatCurrency(member.assigned_shares * sharePrice, currency)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatCurrency(approvedTotal(memberDeposits), currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </DataTable>
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-950">Recent deposits</h2>
          {deposits.length ? (
            <DepositTable deposits={deposits.slice(0, 8)} currency={currency} nameForMember={(id) => memberNames.get(id) ?? "Unknown"} />
          ) : (
            <EmptyState icon={PiggyBank} title="No deposits yet" description="Deposits will appear here after members start submitting them." />
          )}
        </section>
      </div>
    </>
  );
}

function DepositTable({
  deposits,
  currency,
  nameForMember
}: {
  deposits: Deposit[];
  currency: string;
  nameForMember: (memberId: string) => string;
}) {
  return (
    <DataTable>
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-normal text-slate-500">
          <tr>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3">Month</th>
            <th className="px-4 py-3">Member</th>
            <th className="px-4 py-3">Amount</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {deposits.map((deposit) => (
            <tr key={deposit.id}>
              <td className="px-4 py-3 text-slate-600">{formatDate(deposit.deposit_date)}</td>
              <td className="px-4 py-3 text-slate-600">{formatMonth(deposit.deposit_month)}</td>
              <td className="px-4 py-3 font-medium text-slate-900">{nameForMember(deposit.member_id)}</td>
              <td className="px-4 py-3 text-slate-600">{formatCurrency(deposit.amount, currency)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={deposit.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTable>
  );
}

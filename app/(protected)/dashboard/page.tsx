import Link from "next/link";
import { AlertTriangle, Award, Banknote, CalendarCheck, CircleDollarSign, Clock3, Medal, PiggyBank, Target, Trophy, Users } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { WhatsAppReminder, type ExtraRemainingItem, type MonthRemainingGroup } from "@/components/whatsapp-reminder";
import {
  approvedTotal,
  computeTopOnTimeDepositors,
  getSettings,
  isProfileComplete,
  listActiveMemberSummaries,
  listDeposits,
  listMembers,
  listProfileUpdateRequests,
  listShareIncreases,
  pendingTotal,
  type OnTimeRankEntry
} from "@/lib/data";
import { formatCurrency, formatDate, formatMonth } from "@/lib/format";
import { requireUser } from "@/lib/auth";
import type { Deposit, Profile, ShareIncrease } from "@/lib/types";
import { monthNow } from "@/lib/utils";

export default async function DashboardPage() {
  const { supabase, profile } = await requireUser();

  if (profile.role === "ADMIN") {
    const [settings, deposits, members, awaitingIncreases, ownProfileRequests] = await Promise.all([
      getSettings(supabase),
      listDeposits(supabase),
      listMembers(supabase),
      listShareIncreases(supabase, { status: "AWAITING_DEPOSIT" }),
      listProfileUpdateRequests(supabase, { memberId: profile.id, status: "PENDING" })
    ]);
    const showProfilePrompt = !isProfileComplete(profile) && ownProfileRequests.length === 0;
    const activeSummaries = members
      .filter((member) => member.is_active)
      .map((member) => ({
        id: member.id,
        full_name: member.full_name,
        assigned_shares: member.assigned_shares
      }));
    const topOnTime = computeTopOnTimeDepositors(deposits, activeSummaries, 3);

    return (
      <AdminDashboard
        profile={profile}
        members={members}
        deposits={deposits}
        awaitingIncreases={awaitingIncreases}
        topOnTime={topOnTime}
        goalAmount={settings.goal_amount}
        showProfilePrompt={showProfilePrompt}
        currency={settings.currency}
        sharePrice={settings.share_price}
      />
    );
  }

  const [settings, deposits, activeSummaries, awaitingIncreases, ownProfileRequests] = await Promise.all([
    getSettings(supabase),
    listDeposits(supabase),
    listActiveMemberSummaries(),
    listShareIncreases(supabase, { memberId: profile.id, status: "AWAITING_DEPOSIT" }),
    listProfileUpdateRequests(supabase, { memberId: profile.id, status: "PENDING" })
  ]);
  const showProfilePrompt = !isProfileComplete(profile) && ownProfileRequests.length === 0;
  const topOnTime = computeTopOnTimeDepositors(deposits, activeSummaries, 3);
  const totalActiveShares = activeSummaries.reduce((total, member) => total + member.assigned_shares, 0);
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
      topOnTime={topOnTime}
      totalActiveShares={totalActiveShares}
      goalAmount={settings.goal_amount}
      showProfilePrompt={showProfilePrompt}
      currency={settings.currency}
      sharePrice={settings.share_price}
      awaitingIncreases={submittableIncreases}
    />
  );
}

function MemberDashboard({
  profile,
  deposits,
  topOnTime,
  totalActiveShares,
  goalAmount,
  showProfilePrompt,
  currency,
  sharePrice,
  awaitingIncreases
}: {
  profile: Profile;
  deposits: Deposit[];
  topOnTime: OnTimeRankEntry[];
  totalActiveShares: number;
  goalAmount: number;
  showProfilePrompt: boolean;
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

  const groupMonthlyMonths = new Set<string>([
    currentMonth,
    ...deposits.filter((deposit) => deposit.deposit_type === "MONTHLY").map((deposit) => deposit.deposit_month)
  ]);
  const ownSubmittedOrPendingMonths = new Set(
    ownDeposits
      .filter(
        (deposit) =>
          deposit.deposit_type === "MONTHLY" &&
          (deposit.status === "APPROVED" || deposit.status === "PENDING")
      )
      .map((deposit) => deposit.deposit_month)
  );
  const dueMonths =
    profile.assigned_shares > 0
      ? Array.from(groupMonthlyMonths)
          .filter((month) => !ownSubmittedOrPendingMonths.has(month))
          .sort((a, b) => b.localeCompare(a))
      : [];
  const overduePastMonths = dueMonths.filter((month) => month < currentMonth);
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
      {showProfilePrompt ? <ProfileCompletionPrompt /> : null}
      {overduePastMonths.length ? (
        <div className="mb-6 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-red-950">
                Due deposit warning: {overduePastMonths.length} past month{overduePastMonths.length === 1 ? "" : "s"} remaining
              </p>
              <p className="mt-1 text-xs text-red-800">
                Missing deposit for: {overduePastMonths.map((month) => formatMonth(month)).join(", ")} (
                {formatCurrency(overduePastMonths.length * expected, currency)} total due)
              </p>
            </div>
          </div>
          <Link href="/deposits/add" className="btn-danger shrink-0">
            Submit due deposit
          </Link>
        </div>
      ) : null}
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
      <OnTimeRankingSection entries={topOnTime} currentMemberId={profile.id} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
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
        <StatCard
          title="Due months"
          value={String(dueMonths.length)}
          caption={
            overduePastMonths.length
              ? `${overduePastMonths.length} overdue past month(s)`
              : dueMonths.length
                ? `${formatMonth(currentMonth)} pending submission`
                : "All months up to date"
          }
          icon={AlertTriangle}
          tone={overduePastMonths.length ? "red" : dueMonths.length ? "amber" : "teal"}
        />
        <StatCard title="Group accumulated" value={formatCurrency(groupTotal, currency)} caption="All approved group deposits" icon={Banknote} tone="blue" />
      </div>
      <GroupGoalSection
        goalAmount={goalAmount}
        savedAmount={groupTotal}
        monthlyExpected={totalActiveShares * sharePrice}
        currency={currency}
        isAdmin={false}
      />
      <section className="mt-6 sm:mt-8">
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
  profile,
  members,
  deposits,
  awaitingIncreases,
  topOnTime,
  goalAmount,
  showProfilePrompt,
  currency,
  sharePrice
}: {
  profile: Profile;
  members: Profile[];
  deposits: Deposit[];
  awaitingIncreases: ShareIncrease[];
  topOnTime: OnTimeRankEntry[];
  goalAmount: number;
  showProfilePrompt: boolean;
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
      {showProfilePrompt ? <ProfileCompletionPrompt /> : null}
      <OnTimeRankingSection entries={topOnTime} currentMemberId={profile.id} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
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

      <GroupGoalSection
        goalAmount={goalAmount}
        savedAmount={totalSavings}
        monthlyExpected={monthlyExpected}
        currency={currency}
        isAdmin
      />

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

      <div className="mt-6 grid gap-6 sm:mt-8 xl:grid-cols-2">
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

function ProfileCompletionPrompt() {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold text-blue-950">Complete your profile &amp; deposit nominee details</p>
        <p className="mt-1 text-xs text-blue-800">
          Add your phone number, address, and emergency contact / nominee (who receives your deposit funds if anything unforeseen happens).
        </p>
      </div>
      <Link href="/profile" className="btn-primary shrink-0">
        Update profile
      </Link>
    </div>
  );
}

function GroupGoalSection({
  goalAmount,
  savedAmount,
  monthlyExpected,
  currency,
  isAdmin
}: {
  goalAmount: number;
  savedAmount: number;
  monthlyExpected: number;
  currency: string;
  isAdmin: boolean;
}) {
  if (goalAmount <= 0) {
    if (!isAdmin) {
      return null;
    }

    return (
      <section className="panel mt-8 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-950">Group savings goal</h2>
            <p className="text-xs text-slate-500">Set a target amount in Settings to show progress and estimated months to all members.</p>
          </div>
        </div>
        <Link href="/admin/settings" className="btn-secondary shrink-0">
          Set group goal
        </Link>
      </section>
    );
  }

  const remainingAmount = Math.max(0, goalAmount - savedAmount);
  const progressPercent = Math.min(100, (savedAmount / goalAmount) * 100);
  const monthsNeeded =
    remainingAmount === 0 ? 0 : monthlyExpected > 0 ? Math.ceil(remainingAmount / monthlyExpected) : null;

  return (
    <section className="panel mt-8 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Group savings goal</h2>
            <p className="text-xs text-slate-500">
              {remainingAmount === 0
                ? "Target achieved by the group!"
                : monthsNeeded !== null
                  ? `Estimated ${monthsNeeded} month${monthsNeeded === 1 ? "" : "s"} needed at ${formatCurrency(monthlyExpected, currency)}/month`
                  : "Assign active shares to estimate months needed"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
            {progressPercent.toFixed(1)}%
          </span>
          {isAdmin ? (
            <Link href="/admin/settings" className="btn-secondary min-h-8 px-3 py-1 text-xs">
              Edit goal
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-teal-600 transition-[width] duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p className="text-xs font-medium text-slate-500">Saved so far</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-950">{formatCurrency(savedAmount, currency)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p className="text-xs font-medium text-slate-500">Group goal</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-950">{formatCurrency(goalAmount, currency)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p className="text-xs font-medium text-slate-500">Remaining</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-950">{formatCurrency(remainingAmount, currency)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p className="text-xs font-medium text-slate-500">Months needed</p>
          <p className="mt-0.5 text-sm font-semibold text-teal-800">
            {remainingAmount === 0
              ? "Achieved"
              : monthsNeeded !== null
                ? `${monthsNeeded} month${monthsNeeded === 1 ? "" : "s"}`
                : "-"}
          </p>
        </div>
      </div>
    </section>
  );
}

function OnTimeRankingSection({
  entries,
  currentMemberId
}: {
  entries: OnTimeRankEntry[];
  currentMemberId: string;
}) {
  return (
    <section className="mb-6">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-slate-950 sm:text-lg">Top 3 on-time depositors</h2>
        <p className="text-xs text-slate-500">Active members who consistently deposit between the 1st and 15th of the month.</p>
      </div>
      {entries.length ? (
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {entries.map((entry) => {
            const badge =
              entry.rank === 1
                ? {
                    label: "1st · Gold",
                    Icon: Trophy,
                    cardClass: "border-amber-200 bg-amber-50/60",
                    badgeClass: "border-amber-300 bg-amber-100 text-amber-900"
                  }
                : entry.rank === 2
                  ? {
                      label: "2nd · Silver",
                      Icon: Medal,
                      cardClass: "border-slate-300 bg-slate-50",
                      badgeClass: "border-slate-300 bg-slate-200 text-slate-800"
                    }
                  : {
                      label: "3rd · Bronze",
                      Icon: Award,
                      cardClass: "border-orange-200 bg-orange-50/50",
                      badgeClass: "border-orange-300 bg-orange-100 text-orange-900"
                    };
            const BadgeIcon = badge.Icon;
            const ratePercent = Math.round(entry.onTimeRate * 100);
            const isCurrentUser = entry.memberId === currentMemberId;

            return (
              <div key={entry.memberId} className={`panel border p-3.5 sm:p-4 ${badge.cardClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.badgeClass}`}>
                    <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    {badge.label}
                  </span>
                  {isCurrentUser ? (
                    <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                      You
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 text-sm font-semibold text-slate-950 sm:mt-3 sm:text-base">{entry.fullName}</p>
                <p className="mt-0.5 text-xs text-slate-600 sm:mt-1">
                  {entry.onTimeCount} of {entry.totalApprovedMonthly} month{entry.totalApprovedMonthly === 1 ? "" : "s"} on time ({ratePercent}%)
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Trophy}
          title="No on-time rankings yet"
          description="Rankings appear once active members have approved monthly deposits dated between the 1st and 15th."
        />
      )}
    </section>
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

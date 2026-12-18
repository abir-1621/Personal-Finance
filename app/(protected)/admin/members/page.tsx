import { PiggyBank, ShieldCheck, UserPlus } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { IncreaseSharesForm } from "@/components/increase-shares-form";
import { MemberForm } from "@/components/member-form";
import { PageHeader } from "@/components/page-header";
import { PasswordResetButton } from "@/components/password-reset-button";
import { ProfileReviewButtons } from "@/components/profile-review-buttons";
import {
  approvedTotal,
  expectedMonthlyDeposit,
  getSettings,
  listDeposits,
  listMembers,
  listProfileUpdateRequests,
  listShareIncreases
} from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { monthNow } from "@/lib/utils";

export default async function AdminMembersPage() {
  const { supabase } = await requireAdmin();
  const [settings, members, deposits, shareIncreases, pendingProfileRequests] = await Promise.all([
    getSettings(supabase),
    listMembers(supabase),
    listDeposits(supabase),
    listShareIncreases(supabase, { status: "AWAITING_DEPOSIT" }),
    listProfileUpdateRequests(supabase, { status: "PENDING" })
  ]);
  const memberById = new Map(members.map((member) => [member.id, member]));
  const currentMonth = monthNow();
  const approvedMonthlyDeposits = deposits.filter((deposit) => deposit.status === "APPROVED" && deposit.deposit_type === "MONTHLY");
  const monthPrice = new Map<string, number>();

  for (const deposit of approvedMonthlyDeposits) {
    const existing = monthPrice.get(deposit.deposit_month) ?? 0;
    if (deposit.share_price_snapshot > existing) {
      monthPrice.set(deposit.deposit_month, deposit.share_price_snapshot);
    }
  }

  return (
    <>
      <PageHeader title="Members" description="Admin-created users with admin-assigned share counts." />
      {pendingProfileRequests.length ? (
        <section className="panel mb-6 border-amber-200 bg-amber-50/40 p-5">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-700" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-slate-950">
              Pending profile &amp; nominee approvals ({pendingProfileRequests.length})
            </h2>
          </div>
          <div className="space-y-3">
            {pendingProfileRequests.map((req) => {
              const member = memberById.get(req.member_id);
              return (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-slate-950">
                      {member?.full_name ?? "Member"}{" "}
                      <span className="font-normal text-slate-500">({member?.email ?? req.member_id})</span>
                    </p>
                    <p className="text-xs text-slate-600">
                      <strong>Phone:</strong> {req.phone} · <strong>Address:</strong> {req.address}
                    </p>
                    <p className="text-xs text-slate-600">
                      <strong>Nominee:</strong> {req.nominee_name}
                      {req.nominee_relation ? ` (${req.nominee_relation})` : ""} · <strong>Phone:</strong>{" "}
                      {req.nominee_phone} · <strong>NID:</strong> {req.nominee_nid ?? "-"}
                    </p>
                  </div>
                  <ProfileReviewButtons requestId={req.id} />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
      <section className="panel mb-6 p-5">
        <div className="mb-4 flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-950">Create member</h2>
        </div>
        <MemberForm mode="create" settings={settings} />
      </section>
      {members.length ? (
        <DataTable>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-normal text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Assigned shares</th>
                <th className="px-4 py-3">Expected monthly</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Total deposited</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => {
                const totalDeposited = approvedTotal(deposits.filter((deposit) => deposit.member_id === member.id));
                const memberAwaiting = shareIncreases.filter((item) => item.member_id === member.id);
                const memberPaidCurrentMonth = approvedMonthlyDeposits.some(
                  (deposit) => deposit.member_id === member.id && deposit.deposit_month === currentMonth
                );
                let perShareBaseline = 0;
                for (const [month, price] of monthPrice.entries()) {
                  if (month < currentMonth || (month === currentMonth && memberPaidCurrentMonth)) {
                    perShareBaseline += price;
                  }
                }
                return (
                  <tr key={member.id} className="align-top">
                    <td className="px-4 py-3">
                      <details>
                        <summary className="cursor-pointer font-medium text-slate-900">
                          {member.full_name}
                          {memberAwaiting.length ? (
                            <span className="ml-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                              Extra deposit due
                            </span>
                          ) : null}
                        </summary>
                        <div className="mt-4 grid min-w-[320px] gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 xl:min-w-[520px]">
                          <MemberForm mode="edit" member={member} settings={settings} />
                          {member.is_active ? (
                            <IncreaseSharesForm
                              member={member}
                              perShareBaseline={perShareBaseline}
                              currency={settings.currency}
                              awaitingIncreases={memberAwaiting}
                            />
                          ) : null}
                          <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
                            <p className="font-semibold text-slate-900">Approved contact &amp; nominee</p>
                            {member.phone || member.nominee_name ? (
                              <div className="mt-2 space-y-1">
                                <p>
                                  <strong>Phone:</strong> {member.phone ?? "-"} · <strong>Address:</strong>{" "}
                                  {member.address ?? "-"}
                                </p>
                                <p>
                                  <strong>Nominee:</strong> {member.nominee_name ?? "-"}
                                  {member.nominee_relation ? ` (${member.nominee_relation})` : ""} ·{" "}
                                  <strong>Phone:</strong> {member.nominee_phone ?? "-"} · <strong>NID:</strong>{" "}
                                  {member.nominee_nid ?? "-"}
                                </p>
                              </div>
                            ) : (
                              <p className="mt-1 text-slate-500">Not submitted/approved yet.</p>
                            )}
                          </div>
                          <PasswordResetButton member={member} />
                        </div>
                      </details>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{member.email}</td>
                    <td className="px-4 py-3 text-slate-600">{member.role}</td>
                    <td className="px-4 py-3 text-slate-600">{member.assigned_shares}</td>
                    <td className="px-4 py-3 text-slate-600">{formatCurrency(expectedMonthlyDeposit(member, settings), settings.currency)}</td>
                    <td className="px-4 py-3">
                      <span className={member.is_active ? "text-emerald-700" : "text-red-700"}>{member.is_active ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatCurrency(totalDeposited, settings.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTable>
      ) : (
        <EmptyState icon={PiggyBank} title="No members yet" description="Create the first member using the form above." />
      )}
    </>
  );
}

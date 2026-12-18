import Link from "next/link";
import { PiggyBank } from "lucide-react";
import { DepositForm } from "@/components/deposit-form";
import { EmptyState } from "@/components/empty-state";
import { ExtraDepositForm } from "@/components/extra-deposit-form";
import { PageHeader } from "@/components/page-header";
import { getDepositById, getSettings, listDeposits, listMembers, listShareIncreases } from "@/lib/data";
import { getReceiptUrl } from "@/lib/receipts";
import { requireUser } from "@/lib/auth";
import type { Profile } from "@/lib/types";

type AddDepositPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AddDepositPage({ searchParams }: AddDepositPageProps) {
  const params = (await searchParams) ?? {};
  const editId = stringParam(params.edit);
  const { supabase, profile } = await requireUser();
  const [settings, shareIncreases, ownDeposits] = await Promise.all([
    getSettings(supabase),
    listShareIncreases(supabase, { memberId: profile.id, status: "AWAITING_DEPOSIT" }),
    listDeposits(supabase, { memberId: profile.id })
  ]);
  const allMembers = profile.role === "ADMIN" ? await listMembers(supabase) : [profile];
  const activeMembers = allMembers.filter((member) => member.is_active);
  const activeExtraDepositByIncrease = new Map(
    ownDeposits
      .filter((deposit) => deposit.share_increase_id && (deposit.status === "PENDING" || deposit.status === "APPROVED"))
      .map((deposit) => [deposit.share_increase_id as string, deposit])
  );
  const submittableIncreases = shareIncreases.filter((item) => !activeExtraDepositByIncrease.has(item.id));
  const pendingExtraDeposits = ownDeposits.filter(
    (deposit) => deposit.deposit_type === "EXTRA" && deposit.status === "PENDING"
  );

  if (editId) {
    const deposit = await getDepositById(supabase, editId);
    const canEdit =
      Boolean(deposit) &&
      deposit?.status === "PENDING" &&
      (profile.role === "ADMIN" || deposit.member_id === profile.id);
    const receiptUrl = canEdit && deposit ? await getReceiptUrl(supabase, deposit.receipt_path) : null;
    const formMembers = profile.role === "ADMIN" ? memberListForEdit(allMembers, activeMembers, deposit?.member_id) : [profile];

    return (
      <>
        <PageHeader
          title="Edit deposit"
          description="Pending deposits can be updated before approval."
          action={
            <Link href="/deposits/history" className="btn-secondary">
              Back to history
            </Link>
          }
        />
        <section className="panel max-w-3xl p-5">
          {canEdit && deposit ? (
            <DepositForm
              mode="edit"
              currentProfile={profile}
              members={formMembers}
              settings={settings}
              deposit={deposit}
              receiptUrl={receiptUrl}
              returnTo="/deposits/history"
            />
          ) : (
            <EmptyState
              icon={PiggyBank}
              title="Deposit cannot be edited"
              description={
                deposit?.status === "APPROVED"
                  ? "Approved deposits are locked."
                  : "Only your own pending deposits can be edited before approval."
              }
            />
          )}
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Add deposit"
        description="The amount is calculated from assigned shares and the current share price at submit time."
      />
      <section className="panel max-w-3xl p-5">
        {activeMembers.length ? (
          <DepositForm mode="create" currentProfile={profile} members={activeMembers} settings={settings} />
        ) : (
          <EmptyState icon={PiggyBank} title="No active members" description="Activate a member before adding deposits." />
        )}
      </section>
      <section id="extra-deposit" className="panel mt-6 max-w-3xl space-y-4 p-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">Extra deposit (share increase catch-up)</h2>
          <p className="mt-1 text-sm text-slate-500">
            When an admin assigns extra shares, submit the locked catch-up deposit here with Pending status for approval.
          </p>
        </div>
        {pendingExtraDeposits.length ? (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-medium">You have a pending extra deposit awaiting admin approval.</p>
            <div className="flex flex-wrap gap-2">
              {pendingExtraDeposits.map((deposit) => (
                <Link key={deposit.id} href={`/deposits/add?edit=${deposit.id}`} className="btn-secondary min-h-8 px-3 py-1">
                  Edit pending extra deposit
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        {submittableIncreases.length ? (
          <div className="space-y-4">
            {submittableIncreases.map((increase) => (
              <ExtraDepositForm key={increase.id} shareIncrease={increase} currency={settings.currency} />
            ))}
          </div>
        ) : !pendingExtraDeposits.length ? (
          <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            No extra share catch-up deposit is currently required for your account.
          </p>
        ) : null}
      </section>
    </>
  );
}

function stringParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function memberListForEdit(allMembers: Profile[], activeMembers: Profile[], memberId?: string) {
  const memberIsActive = activeMembers.some((member) => member.id === memberId);

  if (!memberId || memberIsActive) {
    return activeMembers.length ? activeMembers : allMembers;
  }

  const editMember = allMembers.find((member) => member.id === memberId);
  return editMember ? [editMember, ...activeMembers] : activeMembers;
}

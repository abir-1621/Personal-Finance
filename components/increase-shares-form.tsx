"use client";

import { useActionState, useState } from "react";
import { increaseMemberSharesAction } from "@/app/actions/members";
import { SubmitButton } from "@/components/submit-button";
import { useActionToast } from "@/components/toast-provider";
import { formatCurrency } from "@/lib/format";
import type { Profile, ShareIncrease } from "@/lib/types";

type IncreaseSharesFormProps = {
  member: Profile;
  perShareBaseline: number;
  currency: string;
  awaitingIncreases: ShareIncrease[];
};

export function IncreaseSharesForm({
  member,
  perShareBaseline,
  currency,
  awaitingIncreases
}: IncreaseSharesFormProps) {
  const [state, action] = useActionState(increaseMemberSharesAction, {});
  useActionToast(state);
  const [addedShares, setAddedShares] = useState(1);
  const safeAdded = Number.isFinite(addedShares) && addedShares > 0 ? Math.floor(addedShares) : 0;
  const requiredAmount = safeAdded * perShareBaseline;

  return (
    <div className="space-y-3 rounded-lg border border-teal-200 bg-teal-50/50 p-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-950">Increase shares (with catch-up deposit)</h3>
        <p className="mt-1 text-xs text-slate-600">
          Assign extra shares first. The member will then submit a locked pending extra deposit to match existing shareholders.
        </p>
      </div>

      {awaitingIncreases.length ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Awaiting member extra deposit:{" "}
          {awaitingIncreases.map((item) => `+${item.added_shares} share(s) (${formatCurrency(item.required_amount, currency)})`).join(", ")}
        </div>
      ) : null}

      <form action={action} className="space-y-3">
        <input type="hidden" name="id" value={member.id} />
        {state.error ? (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{state.error}</div>
        ) : null}
        {state.success ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {state.success}
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="form-label">Extra shares to add</span>
            <input
              className="form-input"
              name="added_shares"
              type="number"
              min={1}
              step={1}
              value={addedShares}
              onChange={(event) => setAddedShares(Number(event.target.value))}
              required
            />
          </label>
          <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <div>
              New total shares: <span className="font-semibold text-slate-950">{member.assigned_shares + safeAdded}</span>
            </div>
            <div className="mt-1">
              Historical per-share: <span className="font-semibold text-slate-950">{formatCurrency(perShareBaseline, currency)}</span>
            </div>
            <div className="mt-1">
              Locked extra deposit: <span className="font-semibold text-teal-800">{formatCurrency(requiredAmount, currency)}</span>
            </div>
          </div>
        </div>
        <SubmitButton
          pendingLabel="Assigning shares"
          pendingDescription="Updating member shares and calculating locked catch-up deposit..."
          className="btn-primary"
        >
          Assign +{safeAdded || 1} share(s)
        </SubmitButton>
      </form>
    </div>
  );
}

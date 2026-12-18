"use client";

import { useActionState } from "react";
import { ShieldAlert } from "lucide-react";
import { requestProfileUpdateAction } from "@/app/actions/profile";
import { SubmitButton } from "@/components/submit-button";
import { useActionToast } from "@/components/toast-provider";
import type { Profile, ProfileUpdateRequest } from "@/lib/types";

type ProfileFormProps = {
  profile: Profile;
  pendingRequest: ProfileUpdateRequest | null;
};

export function ProfileForm({ profile, pendingRequest }: ProfileFormProps) {
  const [state, action] = useActionState(requestProfileUpdateAction, {});
  useActionToast(state);
  const source = pendingRequest ?? profile;

  return (
    <form action={action} className="space-y-5">
      <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
        <div>
          <p className="font-semibold">Nominee &amp; Emergency Contact Policy</p>
          <p className="mt-1 text-xs text-blue-800">
            The emergency contact you provide below acts as the <strong>nominee for your deposits</strong>. If anything
            unforeseen happens, your accumulated deposit money will be returned to this nominee.
            {profile.role === "ADMIN"
              ? " Admin profile updates are saved directly."
              : " Any submission or update requires admin approval before taking effect."}
          </p>
        </div>
      </div>

      {pendingRequest ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Update pending admin approval</p>
          <p className="mt-1 text-xs text-amber-800">
            You have a pending profile &amp; nominee update submitted on{" "}
            {new Date(pendingRequest.created_at).toLocaleDateString()}. Submitting again will update your pending request.
          </p>
        </div>
      ) : null}

      {state.error ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>
      ) : null}
      {state.success ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.success}
        </div>
      ) : null}

      <div className="space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-normal text-slate-500">Your contact information</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="form-label">Phone number</span>
            <input
              className="form-input"
              name="phone"
              type="tel"
              defaultValue={source.phone ?? ""}
              placeholder="+880 1XXX-XXXXXX"
              required
            />
          </label>
          <label className="space-y-2 sm:col-span-2">
            <span className="form-label">Address</span>
            <textarea
              className="form-input min-h-20 resize-y"
              name="address"
              defaultValue={source.address ?? ""}
              placeholder="House, street, city, postal code"
              maxLength={300}
              required
            />
          </label>
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-200 pt-5">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-normal text-slate-500">
            Emergency contact / Deposit nominee
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Nominee receives your deposit balance in case of any emergency or unforeseen event.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="form-label">Nominee full name</span>
            <input
              className="form-input"
              name="nominee_name"
              defaultValue={source.nominee_name ?? ""}
              placeholder="Full legal name"
              required
            />
          </label>
          <label className="space-y-2">
            <span className="form-label">Nominee phone number</span>
            <input
              className="form-input"
              name="nominee_phone"
              type="tel"
              defaultValue={source.nominee_phone ?? ""}
              placeholder="+880 1XXX-XXXXXX"
              required
            />
          </label>
          <label className="space-y-2">
            <span className="form-label">Nominee NID / ID number (optional)</span>
            <input
              className="form-input"
              name="nominee_nid"
              defaultValue={source.nominee_nid ?? ""}
              placeholder="National ID number (optional)"
            />
          </label>
          <label className="space-y-2">
            <span className="form-label">Relationship (optional)</span>
            <input
              className="form-input"
              name="nominee_relation"
              defaultValue={source.nominee_relation ?? ""}
              placeholder="e.g. Spouse, Parent, Sibling"
            />
          </label>
        </div>
      </div>

      <SubmitButton
        pendingLabel={profile.role === "ADMIN" ? "Saving profile" : "Submitting profile"}
        pendingDescription={
          profile.role === "ADMIN"
            ? "Saving your contact and nominee details..."
            : "Sending your contact and nominee details for admin approval..."
        }
      >
        {profile.role === "ADMIN" ? "Save profile" : "Submit for admin approval"}
      </SubmitButton>
    </form>
  );
}

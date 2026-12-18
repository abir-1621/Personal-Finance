import { CheckCircle2, Clock3, UserCircle, XCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ProfileForm } from "@/components/profile-form";
import { isProfileComplete, listProfileUpdateRequests } from "@/lib/data";
import { requireUser } from "@/lib/auth";

export default async function ProfilePage() {
  const { supabase, profile } = await requireUser();
  const requests = await listProfileUpdateRequests(supabase, { memberId: profile.id });
  const pendingRequest = requests.find((item) => item.status === "PENDING") ?? null;
  const latestReviewed = requests.find((item) => item.status !== "PENDING") ?? null;
  const completed = isProfileComplete(profile);

  return (
    <>
      <PageHeader
        title="My profile & nominee"
        description="Manage your contact details and deposit nominee. All submissions require admin approval."
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <section className="panel p-5">
          <ProfileForm profile={profile} pendingRequest={pendingRequest} />
        </section>

        <aside className="space-y-4">
          <section className="panel p-5">
            <div className="flex items-center gap-2">
              <UserCircle className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-950">Approved profile</h2>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">{profile.full_name}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Email</dt>
                <dd className="text-slate-700">{profile.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Phone</dt>
                <dd className="text-slate-700">{profile.phone || "Not approved yet"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Address</dt>
                <dd className="text-slate-700">{profile.address || "Not approved yet"}</dd>
              </div>
              <div className="border-t border-slate-200 pt-2.5">
                <dt className="text-xs font-medium text-slate-500">Deposit nominee</dt>
                <dd className="font-medium text-slate-900">
                  {profile.nominee_name
                    ? `${profile.nominee_name}${profile.nominee_relation ? ` (${profile.nominee_relation})` : ""}`
                    : "Not approved yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Nominee phone</dt>
                <dd className="text-slate-700">{profile.nominee_phone || "-"}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Nominee NID</dt>
                <dd className="text-slate-700">{profile.nominee_nid || "-"}</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium">
              {completed ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span className="text-emerald-800">Profile &amp; nominee verified</span>
                </>
              ) : (
                <>
                  <Clock3 className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span className="text-amber-800">Incomplete — submit details for admin approval</span>
                </>
              )}
            </div>
          </section>

          {latestReviewed?.status === "REJECTED" && !pendingRequest ? (
            <section className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <div className="flex items-center gap-2 font-semibold">
                <XCircle className="h-4 w-4 text-red-700" aria-hidden="true" />
                Last profile update was rejected
              </div>
              <p className="mt-1 text-xs text-red-800">
                Please review your contact and nominee details and submit a new update for approval.
              </p>
            </section>
          ) : null}
        </aside>
      </div>
    </>
  );
}

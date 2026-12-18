"use client";

import { useEffect, useId, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { reviewProfileUpdateAction } from "@/app/actions/profile";
import { useActionLoading } from "@/components/action-loading-provider";
import { useToast } from "@/components/toast-provider";

export function ProfileReviewButtons({ requestId }: { requestId: string }) {
  const router = useRouter();
  const actionLoading = useActionLoading();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const loadingId = useId();

  useEffect(() => {
    if (!actionLoading) {
      return;
    }

    actionLoading.setPending(
      loadingId,
      isPending,
      "Reviewing profile update",
      "Updating member contact & nominee details..."
    );

    return () => {
      actionLoading.setPending(loadingId, false);
    };
  }, [actionLoading, isPending, loadingId]);

  function handleReview(status: "APPROVED" | "REJECTED") {
    const formData = new FormData();
    formData.set("id", requestId);
    formData.set("status", status);

    startTransition(async () => {
      try {
        await reviewProfileUpdateAction(formData);
        toast?.success(status === "APPROVED" ? "Profile & nominee approved." : "Profile update rejected.");
        router.refresh();
      } catch (error) {
        toast?.error(error instanceof Error ? error.message : "Unable to review profile request.");
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className="btn-primary min-h-8 px-3 py-1 text-xs"
        disabled={isPending}
        onClick={() => handleReview("APPROVED")}
      >
        {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
        Approve
      </button>
      <button
        type="button"
        className="btn-secondary min-h-8 px-3 py-1 text-xs"
        disabled={isPending}
        onClick={() => handleReview("REJECTED")}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        Reject
      </button>
    </div>
  );
}

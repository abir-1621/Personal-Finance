"use client";

import { useEffect, useId, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { setDepositStatusAction } from "@/app/actions/deposits";
import { useActionLoading } from "@/components/action-loading-provider";
import { useToast } from "@/components/toast-provider";

type DepositStatusButtonProps = {
  id: string;
  status: "APPROVED" | "REJECTED";
  returnTo: string;
  icon: "approve" | "reject";
};

export function DepositStatusButton({ id, status, returnTo, icon }: DepositStatusButtonProps) {
  const router = useRouter();
  const actionLoading = useActionLoading();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const loadingId = useId();
  const label = status === "APPROVED" ? "Approving deposit" : "Rejecting deposit";
  const Icon = icon === "approve" ? Check : X;

  useEffect(() => {
    if (!actionLoading) {
      return;
    }

    actionLoading.setPending(
      loadingId,
      isPending,
      label,
      status === "APPROVED"
        ? "Approving deposit and refreshing totals..."
        : "Updating deposit status and refreshing..."
    );

    return () => {
      actionLoading.setPending(loadingId, false);
    };
  }, [actionLoading, isPending, label, loadingId, status]);

  function handleClick() {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("status", status);
    formData.set("return_to", returnTo);
    formData.set("no_redirect", "1");

    startTransition(async () => {
      try {
        await setDepositStatusAction(formData);
        toast?.success(status === "APPROVED" ? "Deposit approved." : "Deposit rejected.");
        router.refresh();
      } catch (error) {
        toast?.error(error instanceof Error ? error.message : "Unable to update deposit status.");
      }
    });
  }

  return (
    <button
      type="button"
      className="btn-secondary min-h-8 px-2 py-1"
      title={status === "APPROVED" ? "Approve" : "Reject"}
      disabled={isPending}
      onClick={handleClick}
    >
      {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}

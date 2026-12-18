"use client";

import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { FormPendingSync } from "@/components/action-loading-provider";
import { cn } from "@/lib/utils";

type SubmitButtonProps = {
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
  pendingDescription?: string;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
};

export function SubmitButton({
  children,
  className,
  pendingLabel = "Saving",
  pendingDescription,
  variant = "primary",
  disabled = false
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const variantClass =
    variant === "danger" ? "btn-danger" : variant === "secondary" ? "btn-secondary" : "btn-primary";

  return (
    <>
      <FormPendingSync label={pendingLabel} description={pendingDescription} />
      <button type="submit" className={cn(variantClass, className)} disabled={pending || disabled}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {pending ? `${pendingLabel}...` : children}
      </button>
    </>
  );
}

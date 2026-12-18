"use client";

import { FormPendingSync } from "@/components/action-loading-provider";

type ConfirmDialogProps = {
  action: (formData: FormData) => void | Promise<void>;
  message: string;
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
};

export function ConfirmDialog({ action, message, children, className, pendingLabel = "Deleting" }: ConfirmDialogProps) {
  return (
    <form
      action={action}
      className={className}
      onSubmit={(event) => {
        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      <FormPendingSync label={pendingLabel} />
      {children}
    </form>
  );
}

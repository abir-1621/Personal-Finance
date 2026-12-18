"use client";

import { createContext, useCallback, useContext, useEffect, useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";

type PendingEntry = {
  id: string;
  label: string;
};

type ActionLoadingContextValue = {
  setPending: (id: string, pending: boolean, label?: string) => void;
};

const ActionLoadingContext = createContext<ActionLoadingContextValue | null>(null);

export function ActionLoadingProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<PendingEntry[]>([]);

  const setPending = useCallback((id: string, pending: boolean, label = "Processing") => {
    setEntries((current) => {
      const exists = current.some((entry) => entry.id === id);

      if (pending) {
        if (exists) {
          return current.map((entry) => (entry.id === id ? { ...entry, label } : entry));
        }

        return [...current, { id, label }];
      }

      if (!exists) {
        return current;
      }

      return current.filter((entry) => entry.id !== id);
    });
  }, []);

  const activeEntry = entries[entries.length - 1] ?? null;

  return (
    <ActionLoadingContext.Provider value={{ setPending }}>
      {children}
      {activeEntry ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 px-4 backdrop-blur-[2px]"
          role="status"
          aria-live="polite"
          aria-label={activeEntry.label}
        >
          <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-5 text-center shadow-lg">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-700">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-950">{activeEntry.label}...</p>
              <p className="mt-1 text-xs text-slate-500">Please wait while your request is being processed.</p>
            </div>
          </div>
        </div>
      ) : null}
    </ActionLoadingContext.Provider>
  );
}

export function useActionLoading() {
  return useContext(ActionLoadingContext);
}

export function FormPendingSync({ label = "Processing" }: { label?: string }) {
  const context = useContext(ActionLoadingContext);
  const { pending } = useFormStatus();
  const id = useId();

  useEffect(() => {
    if (!context) {
      return;
    }

    context.setPending(id, pending, label);

    return () => {
      context.setPending(id, false);
    };
  }, [context, id, label, pending]);

  return null;
}

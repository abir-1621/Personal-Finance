"use client";

import { createContext, useCallback, useContext, useEffect, useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";

type PendingEntry = {
  id: string;
  label: string;
  description?: string;
};

type ActionLoadingContextValue = {
  setPending: (id: string, pending: boolean, label?: string, description?: string) => void;
};

const ActionLoadingContext = createContext<ActionLoadingContextValue | null>(null);

export function ActionLoadingProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<PendingEntry[]>([]);
  const [slowNotice, setSlowNotice] = useState(false);

  const setPending = useCallback(
    (id: string, pending: boolean, label = "Processing", description?: string) => {
      setEntries((current) => {
        const exists = current.some((entry) => entry.id === id);

        if (pending) {
          if (exists) {
            return current.map((entry) => (entry.id === id ? { ...entry, label, description } : entry));
          }

          return [...current, { id, label, description }];
        }

        if (!exists) {
          return current;
        }

        return current.filter((entry) => entry.id !== id);
      });
    },
    []
  );

  const activeEntry = entries[entries.length - 1] ?? null;

  useEffect(() => {
    if (!activeEntry) {
      setSlowNotice(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setSlowNotice(true);
    }, 4000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [activeEntry]);

  return (
    <ActionLoadingContext.Provider value={{ setPending }}>
      {children}
      {activeEntry ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 backdrop-blur-[3px]"
          role="status"
          aria-live="polite"
          aria-label={activeEntry.label}
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
            <div className="flex flex-col items-center px-6 py-6 text-center">
              <div className="relative flex h-14 w-14 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-teal-100 opacity-75" />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-teal-200 bg-teal-50 text-teal-700">
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-4 text-base font-semibold text-slate-950">{activeEntry.label}...</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                {slowNotice
                  ? "Still working — uploading files or syncing with the server. Please keep this page open."
                  : (activeEntry.description ?? "Please wait while we save your changes.")}
              </p>
            </div>
            <div className="h-1.5 w-full overflow-hidden bg-teal-100">
              <div className="route-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-teal-600 via-teal-500 to-blue-600" />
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

export function FormPendingSync({
  label = "Processing",
  description
}: {
  label?: string;
  description?: string;
}) {
  const context = useContext(ActionLoadingContext);
  const { pending } = useFormStatus();
  const id = useId();

  useEffect(() => {
    if (!context) {
      return;
    }

    context.setPending(id, pending, label, description);

    return () => {
      context.setPending(id, false);
    };
  }, [context, description, id, label, pending]);

  return null;
}

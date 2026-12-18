"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ActionState } from "@/lib/types";

type ToastTone = "success" | "error" | "info";

type ToastItem = {
  id: number;
  tone: ToastTone;
  message: string;
};

type ToastContextValue = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const NOTICE_MESSAGES: Record<string, { tone: ToastTone; message: string }> = {
  deposit_created: { tone: "success", message: "Deposit submitted with Pending status." },
  extra_deposit_created: { tone: "success", message: "Extra catch-up deposit submitted with Pending status." },
  deposit_updated: { tone: "success", message: "Deposit updated successfully." },
  deposit_deleted: { tone: "success", message: "Deposit deleted." }
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextIdRef.current++;
      setToasts((current) => [...current.slice(-3), { id, tone, message }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const value: ToastContextValue = {
    success: useCallback((message: string) => push("success", message), [push]),
    error: useCallback((message: string) => push("error", message), [push]),
    info: useCallback((message: string) => push("info", message), [push])
  };

  return (
    <ToastContext.Provider value={value}>
      <Suspense fallback={null}>
        <NoticeQueryListener onPush={push} />
      </Suspense>
      {children}
      {toasts.length ? (
        <div
          className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col gap-2 sm:left-auto sm:right-5 sm:w-96"
          aria-live="polite"
        >
          {toasts.map((toast) => {
            const styles =
              toast.tone === "success"
                ? {
                    box: "border-emerald-200 bg-emerald-50 text-emerald-950",
                    icon: "text-emerald-700",
                    Icon: CheckCircle2
                  }
                : toast.tone === "error"
                  ? {
                      box: "border-red-200 bg-red-50 text-red-950",
                      icon: "text-red-700",
                      Icon: AlertCircle
                    }
                  : {
                      box: "border-blue-200 bg-blue-50 text-blue-950",
                      icon: "text-blue-700",
                      Icon: Info
                    };
            const Icon = styles.Icon;

            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${styles.box}`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${styles.icon}`} aria-hidden="true" />
                <p className="flex-1 leading-snug">{toast.message}</p>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  className="rounded p-0.5 opacity-70 transition hover:opacity-100"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

function NoticeQueryListener({ onPush }: { onPush: (tone: ToastTone, message: string) => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const notice = searchParams.get("notice");

    if (!notice) {
      return;
    }

    const entry = NOTICE_MESSAGES[notice];

    if (entry) {
      onPush(entry.tone, entry.message);
    }

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("notice");
    const nextQuery = nextParams.toString();
    const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [onPush, pathname, searchParams]);

  return null;
}

export function useToast() {
  return useContext(ToastContext);
}

export function useActionToast(state: ActionState) {
  const toast = useToast();
  const prevStateRef = useRef<ActionState>(state);

  useEffect(() => {
    if (prevStateRef.current === state || !toast) {
      return;
    }

    prevStateRef.current = state;

    if (state.success) {
      toast.success(state.success);
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, toast]);
}

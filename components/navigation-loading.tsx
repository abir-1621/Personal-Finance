"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

export function NavigationLoading() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loadingLabel, setLoadingLabel] = useState<string | null>(null);

  useEffect(() => {
    setLoadingLabel(null);
  }, [pathname, searchParams]);

  useEffect(() => {
    let timeoutId: number | undefined;

    function startLoading(label: string) {
      setLoadingLabel(label);
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setLoadingLabel(null), 10000);
    }

    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }

      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;

      if (!(target instanceof HTMLAnchorElement) || target.target === "_blank" || target.hasAttribute("download")) {
        return;
      }

      const href = target.getAttribute("href");

      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      const nextUrl = new URL(target.href, window.location.href);

      if (nextUrl.origin !== window.location.origin || nextUrl.href === window.location.href) {
        return;
      }

      startLoading("Loading page...");
    }

    function handleSubmit(event: SubmitEvent) {
      if (event.defaultPrevented) {
        return;
      }

      const form = event.target;

      if (!(form instanceof HTMLFormElement)) {
        return;
      }

      const method = (form.getAttribute("method") ?? "get").toLowerCase();

      if (method === "get") {
        startLoading("Updating view...");
      }
    }

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSubmit, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("submit", handleSubmit, true);
      window.clearTimeout(timeoutId);
    };
  }, []);

  if (!loadingLabel) {
    return null;
  }

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-teal-100" role="status" aria-label={loadingLabel}>
        <div className="route-progress-bar h-full w-1/2 bg-gradient-to-r from-teal-600 via-teal-500 to-blue-600" />
      </div>
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-40 -translate-x-1/2 sm:left-auto sm:right-5 sm:translate-x-0">
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </div>
      </div>
    </>
  );
}

import { Loader2 } from "lucide-react";

export default function ProtectedLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading data">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="skeleton-shimmer h-7 w-48 rounded-md sm:h-8 sm:w-56" />
          <div className="skeleton-shimmer h-4 w-64 max-w-full rounded-md sm:w-80" />
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Loading data...</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="panel space-y-2.5 p-4">
            <div className="skeleton-shimmer h-5 w-24 rounded-full" />
            <div className="skeleton-shimmer h-5 w-36 rounded-md" />
            <div className="skeleton-shimmer h-3.5 w-44 rounded-md" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="panel space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="skeleton-shimmer h-3.5 w-20 rounded-md" />
              <div className="skeleton-shimmer h-8 w-8 rounded-md" />
            </div>
            <div className="skeleton-shimmer h-7 w-28 rounded-md" />
            <div className="skeleton-shimmer h-3 w-24 rounded-md" />
          </div>
        ))}
      </div>

      <div className="panel overflow-hidden p-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="skeleton-shimmer h-5 w-48 rounded-md" />
          <div className="skeleton-shimmer h-8 w-28 rounded-md" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="grid grid-cols-4 gap-3 border-t border-slate-100 pt-3">
              <div className="skeleton-shimmer h-4 rounded-md" />
              <div className="skeleton-shimmer h-4 rounded-md" />
              <div className="skeleton-shimmer h-4 rounded-md" />
              <div className="skeleton-shimmer h-4 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

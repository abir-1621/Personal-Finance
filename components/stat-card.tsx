import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StatCardProps = {
  title: string;
  value: string;
  caption?: string;
  icon: LucideIcon;
  tone?: "teal" | "blue" | "amber" | "red" | "slate";
};

const toneClasses = {
  teal: "bg-teal-50 text-teal-700",
  blue: "bg-blue-50 text-blue-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  slate: "bg-slate-100 text-slate-700"
};

export function StatCard({ title, value, caption, icon: Icon, tone = "teal" }: StatCardProps) {
  return (
    <section className="panel p-3.5 sm:p-5">
      <div className="flex items-start justify-between gap-2.5 sm:gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 sm:text-sm">{title}</p>
          <p className="mt-1 break-words text-lg font-semibold tracking-normal text-slate-950 sm:mt-2 sm:text-2xl">{value}</p>
          {caption ? <p className="mt-1 text-xs text-slate-500 sm:mt-2 sm:text-sm">{caption}</p> : null}
        </div>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md sm:h-10 sm:w-10", toneClasses[tone])}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        </span>
      </div>
    </section>
  );
}

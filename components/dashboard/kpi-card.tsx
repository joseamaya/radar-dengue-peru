import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/format";

type Props = {
  label: string;
  value: string;
  suffix?: string;
  hint?: string;
  icon: LucideIcon;
  delta?: { value: string; direction: "up" | "down" | "flat"; good?: boolean };
  accent?: "teal" | "amber" | "red" | "sky" | "violet" | "slate";
};

const accents = {
  teal: "bg-teal-50 text-teal-700 ring-teal-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  red: "bg-red-50 text-red-700 ring-red-100",
  sky: "bg-sky-50 text-sky-700 ring-sky-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

export function KpiCard({ label, value, suffix, hint, icon: Icon, delta, accent = "teal" }: Props) {
  const DeltaIcon = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : Minus;
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-0.5 opacity-70",
          accent === "teal" && "bg-teal-600",
          accent === "amber" && "bg-amber-500",
          accent === "red" && "bg-red-500",
          accent === "sky" && "bg-sky-500",
          accent === "violet" && "bg-violet-500",
          accent === "slate" && "bg-slate-400",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <span className={cn("rounded-lg p-1.5 ring-1", accents[accent])}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className="mt-3 flex items-baseline gap-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
        {value}
        {suffix ? <span className="text-[11px] font-semibold text-slate-400">{suffix}</span> : null}
      </p>
      <div className="mt-2 flex min-h-[18px] items-center justify-between gap-2">
        {delta ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-[11px] font-bold",
              delta.direction === "flat"
                ? "text-slate-400"
                : delta.good === false
                  ? "text-red-600"
                  : "text-emerald-600",
            )}
          >
            <DeltaIcon className="h-3.5 w-3.5" aria-hidden />
            {delta.value}
          </span>
        ) : (
          <span />
        )}
        {hint ? <span className="text-right text-[10px] leading-tight text-slate-400">{hint}</span> : null}
      </div>
    </div>
  );
}

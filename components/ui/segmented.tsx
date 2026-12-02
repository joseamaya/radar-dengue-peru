"use client";

import { cn } from "@/lib/format";

type Option<T extends string | number> = {
  value: T;
  label: string;
};

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = "sm",
  ariaLabel,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  ariaLabel: string;
}) {
  return (
    <div
      className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-0.5"
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={cn(
              "rounded-lg font-semibold transition-colors",
              size === "sm" ? "px-2.5 py-1.5 text-[11px]" : "px-3.5 py-2 text-xs",
              active
                ? "bg-white text-teal-800 shadow-sm ring-1 ring-slate-200"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function YearPills({
  years,
  selected,
  onToggle,
}: {
  years: number[];
  selected: number[];
  onToggle: (year: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Años a comparar">
      {years.map((year) => {
        const active = selected.includes(year);
        return (
          <button
            key={year}
            type="button"
            onClick={() => onToggle(year)}
            aria-pressed={active}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors",
              active
                ? "bg-teal-700 text-white ring-teal-700"
                : "bg-white text-slate-500 ring-slate-200 hover:text-slate-800",
            )}
          >
            {year}
          </button>
        );
      })}
    </div>
  );
}

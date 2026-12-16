"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownUp, Download, Search } from "lucide-react";
import type { Region } from "@/lib/types";
import { cn, formatDecimal, formatInt, formatPct } from "@/lib/format";

type SortKey = "name" | "cases" | "confirmed" | "probable" | "incidence" | "deaths" | "fatality" | "share";

type Props = {
  regions: Region[];
  selectedUbigeo: string | null;
  onSelect: (ubigeo: string) => void;
  cutoff: string;
};

export function RegionsTable({ regions, selectedUbigeo, onSelect, cutoff }: Props) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("cases");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const rows = useMemo(() => {
    const filtered = regions.filter((region) =>
      region.name.toLowerCase().includes(query.trim().toLowerCase()),
    );
    const value = (region: Region, key: SortKey): number | string => {
      switch (key) {
        case "name":
          return region.name;
        case "cases":
          return region.latest.cases;
        case "confirmed":
          return region.clinical?.confirmed ?? 0;
        case "probable":
          return region.clinical?.probable ?? 0;
        case "incidence":
          return region.latest.incidence ?? 0;
        case "deaths":
          return region.latest.deaths ?? 0;
        case "fatality":
          return region.latest.fatality ?? 0;
        case "share":
          return region.latest.share ?? 0;
      }
    };
    return [...filtered].sort((a, b) => {
      const av = value(a, sortKey);
      const bv = value(b, sortKey);
      if (typeof av === "string" && typeof bv === "string") {
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
  }, [regions, query, sortKey, sortDir]);

  const maxCases = Math.max(...regions.map((r) => r.latest.cases), 1);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  const header = (
    key: SortKey,
    label: string,
    align: "left" | "right" = "right",
    extra?: string,
  ) => (
    <th
      scope="col"
      className={cn(
        "whitespace-nowrap px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500",
        align === "right" ? "text-right" : "text-left",
        extra,
      )}
    >
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={cn(
          "inline-flex items-center gap-1 transition-colors hover:text-teal-700",
          sortKey === key && "text-teal-700",
        )}
      >
        {label}
        <ArrowDownUp className="h-3 w-3" aria-hidden />
      </button>
    </th>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar departamento…"
            aria-label="Buscar departamento"
            className="h-9 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">
            {rows.length} regiones · corte {cutoff}
          </span>
          <a
            href="/data/casos-actual.csv"
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-teal-300 hover:text-teal-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            CSV
          </a>
        </div>
      </div>

      <div className="max-h-[520px] overflow-auto">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
            <tr>
              <th scope="col" className="px-3 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Departamento
              </th>
              {header("cases", "Casos")}
              {header("confirmed", "Confirmados", "right", "hidden md:table-cell")}
              {header("probable", "Probables", "right", "hidden lg:table-cell")}
              {header("incidence", "Incidencia")}
              {header("deaths", "Defunciones", "right", "hidden sm:table-cell")}
              {header("fatality", "Letalidad", "right", "hidden sm:table-cell")}
              {header("share", "% nacional", "right", "hidden lg:table-cell")}
              <th scope="col" className="hidden w-16 px-3 py-2.5 xl:table-cell" />
            </tr>
          </thead>
          <tbody>
            {rows.map((region) => {
              const selected = region.ubigeo === selectedUbigeo;
              return (
                <tr
                  key={region.ubigeo}
                  onClick={() => onSelect(region.ubigeo)}
                  className={cn(
                    "cursor-pointer border-b border-slate-50 transition-colors hover:bg-teal-50/40",
                    selected && "bg-teal-50/70",
                  )}
                >
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          selected ? "bg-teal-600" : "bg-slate-300",
                        )}
                      />
                      <Link
                        href={`/region/${region.ubigeo}`}
                        onClick={(event) => event.stopPropagation()}
                        className="rounded font-semibold text-slate-800 hover:text-teal-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                      >
                        {region.name}
                      </Link>
                      {!region.hasHistory ? (
                        <span
                          title="La fuente abierta no incluye registros históricos de esta región"
                          className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-medium text-slate-400"
                        >
                          sin histórico
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-slate-900">
                    {formatInt(region.latest.cases)}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums text-slate-600 md:table-cell">
                    {formatInt(region.clinical?.confirmed ?? 0)}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums text-slate-600 lg:table-cell">
                    {formatInt(region.clinical?.probable ?? 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                    {formatDecimal(region.latest.incidence ?? 0, 1)}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums text-slate-600 sm:table-cell">
                    {formatInt(region.latest.deaths ?? 0)}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums text-slate-600 sm:table-cell">
                    {formatPct(region.latest.fatality ?? 0, 2)}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums text-slate-500 lg:table-cell">
                    {formatPct(region.latest.share ?? 0, 1)}
                  </td>
                  <td className="hidden px-3 py-2.5 xl:table-cell">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-500"
                        style={{ width: `${Math.max(2, (region.latest.cases / maxCases) * 100)}%` }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

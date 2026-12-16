import Link from "next/link";
import { ArrowUpRight, MapPin, Share2, Skull, ThermometerSun, Users } from "lucide-react";
import type { Region } from "@/lib/types";
import { formatDecimal, formatInt, formatPct } from "@/lib/format";
import { Badge } from "@/components/ui/card";

type Props = {
  region: Region;
  rank: number;
  totalRegions: number;
  year: number;
};

export function RegionPanel({ region, rank, totalRegions, year }: Props) {
  const clinical = region.clinical;
  const totalClinical = clinical
    ? clinical.withoutWarning + clinical.withWarning + clinical.severe
    : 0;
  const rows = clinical
    ? [
        { label: "Sin signos de alarma", value: clinical.withoutWarning, color: "bg-teal-500" },
        { label: "Con signos de alarma", value: clinical.withWarning, color: "bg-amber-500" },
        { label: "Dengue grave", value: clinical.severe, color: "bg-red-500" },
      ]
    : [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Badge tone="teal">
            <MapPin className="h-3 w-3" aria-hidden />
            Región seleccionada
          </Badge>
          <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{region.name}</h3>
          <p className="text-xs text-slate-500">
            Puesto <span className="font-bold text-slate-700">#{rank}</span> de {totalRegions} regiones ·
            Población {formatInt(region.population)}
          </p>
        </div>
        <Link
          href={`/region/${region.ubigeo}`}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-teal-300 hover:text-teal-700"
        >
          Ficha
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Users className="h-3 w-3" aria-hidden /> Casos
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
            {formatInt(region.latest.cases)}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <ThermometerSun className="h-3 w-3" aria-hidden /> Incidencia
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
            {formatDecimal(region.latest.incidence ?? 0, 1)}
          </p>
          <p className="text-[10px] text-slate-400">x 100 mil hab.</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Skull className="h-3 w-3" aria-hidden /> Defunciones
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
            {formatInt(region.latest.deaths ?? 0)}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Share2 className="h-3 w-3" aria-hidden /> Letalidad
          </div>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
            {formatPct(region.latest.fatality ?? 0, 2)}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>Participación nacional</span>
          <span className="font-bold text-slate-700">{formatPct(region.latest.share ?? 0, 1)}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-700"
            style={{ width: `${Math.min(100, region.latest.share ?? 0)}%` }}
          />
        </div>
      </div>

      {clinical && totalClinical > 0 ? (
        <div className="mt-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Formas clínicas {year}
          </p>
          <div className="mt-2 space-y-2">
            {rows.map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-600">{row.label}</span>
                  <span className="font-bold tabular-nums text-slate-800">
                    {formatInt(row.value)}{" "}
                    <span className="font-medium text-slate-400">
                      ({formatDecimal((row.value / totalClinical) * 100, 1)}%)
                    </span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${row.color}`}
                    style={{ width: `${Math.max(1, (row.value / totalClinical) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-auto pt-5">
        <Link
          href={`/region/${region.ubigeo}`}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-teal-800"
        >
          Ver tendencia y detalle regional
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

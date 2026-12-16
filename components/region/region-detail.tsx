"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Bug,
  ExternalLink,
  MapPin,
  Share2,
  Skull,
  ThermometerSun,
  TrendingUp,
  Users,
} from "lucide-react";
import type { DashboardData, Region } from "@/lib/types";
import { buildDonutOption, buildRegionWeeklyOption, buildRegionYearOption } from "@/lib/chart-options";
import { formatDateEs, formatDecimal, formatInt, formatPct, formatRegionName } from "@/lib/format";
import { Card, SectionHeader, Badge } from "@/components/ui/card";
import { EChart } from "@/components/charts/echart";

type Props = {
  data: DashboardData;
  region: Region;
  rank: number;
};

export function RegionDetail({ data, region, rank }: Props) {
  const { meta, national } = data;
  const historyYears = region.weekly.map(([year]) => year);
  const historyRange = historyYears.length
    ? `${Math.min(...historyYears)}–${Math.max(...historyYears)}`
    : null;
  const lastHistoryYear = historyYears.length ? Math.max(...historyYears) : null;
  const clinical = region.clinical;
  const totalClinical = clinical
    ? clinical.withoutWarning + clinical.withWarning + clinical.severe
    : 0;
  const clinicalOption = clinical
    ? buildDonutOption(
        [
          { name: "Sin signos de alarma", value: clinical.withoutWarning },
          { name: "Con signos de alarma", value: clinical.withWarning },
          { name: "Dengue grave", value: clinical.severe },
        ],
        ["#0f766e", "#f59e0b", "#dc2626"],
      )
    : null;
  const yearlyOption = buildRegionYearOption(region, data.meta.week);
  const weeklyOption = region.hasHistory ? buildRegionWeeklyOption(region) : null;

  const kpis = [
    { label: "Casos acumulados", value: formatInt(region.latest.cases), icon: Users, hint: `${formatPct(region.latest.share ?? 0, 1)} del total nacional` },
    { label: "Incidencia", value: formatDecimal(region.latest.incidence ?? 0, 1), icon: TrendingUp, hint: "por 100 mil habitantes" },
    { label: "Defunciones", value: formatInt(region.latest.deaths ?? 0), icon: Skull, hint: `${formatInt(region.latest.deathsRelated ?? 0)} relacionadas + ${formatInt(region.latest.deathsInvestigation ?? 0)} en investigación` },
    { label: "Letalidad", value: formatPct(region.latest.fatality ?? 0, 2), icon: Share2, hint: "defunciones / casos" },
    { label: "Confirmados", value: formatInt(clinical?.confirmed ?? 0), icon: ThermometerSun, hint: `${formatPct(clinical?.confirmedPct ?? 0, 1)} del total regional` },
    { label: "Probables", value: formatInt(clinical?.probable ?? 0), icon: MapPin, hint: `${formatPct(clinical?.probablePct ?? 0, 1)} del total regional` },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7f6]">
      <header className="relative overflow-hidden bg-[#082f2b] text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(800px 380px at 10% -10%, rgba(45,212,191,.26), transparent 60%), radial-gradient(620px 320px at 95% 0%, rgba(14,165,233,.16), transparent 55%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-teal-100/80 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Volver al tablero nacional
            </Link>
            <div className="flex items-center gap-2">
              <Link href="/" className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                <Bug className="h-3.5 w-3.5 text-teal-200" aria-hidden />
                <span className="text-[11px] font-bold">Radar Dengue Perú</span>
              </Link>
              <a
                href={meta.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-teal-50/90 hover:bg-white/10"
              >
                Fuente <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </div>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_0.6fr] lg:items-end">
            <div>
              <Badge tone="teal" className="border-teal-200/20 bg-teal-300/10 text-teal-100 ring-teal-200/20">
                <MapPin className="h-3 w-3" aria-hidden /> Departamento
              </Badge>
              <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{region.name}</h1>
              <p className="mt-2 text-sm text-teal-50/70">
                Puesto <strong className="text-teal-100">#{rank}</strong> de {data.regions.length} regiones por casos ·
                Población {formatInt(region.population)} habitantes
              </p>
              <p className="mt-1 text-[11px] text-teal-100/50">
                Corte al {formatDateEs(meta.cutoffDate)} · Semana epidemiológica {meta.week} de {meta.year}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-4 backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-200/80">Participación nacional</span>
                <span className="text-lg font-extrabold">{formatPct(region.latest.share ?? 0, 2)}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-teal-300"
                  style={{ width: `${Math.min(100, region.latest.share ?? 0)}%` }}
                />
              </div>
              <p className="mt-2 text-[10px] text-teal-100/50">
                {formatInt(region.latest.cases)} de {formatInt(national.latest.cases)} casos del país
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 lg:px-8">
        <section className="relative z-10 -mt-10 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {kpis.map(({ label, value, hint, icon: Icon }) => (
            <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
                <Icon className="h-4 w-4 text-teal-600" aria-hidden />
              </div>
              <p className="mt-2 text-xl font-extrabold tabular-nums text-slate-900">{value}</p>
              <p className="mt-1 text-[10px] leading-tight text-slate-400">{hint}</p>
            </div>
          ))}
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Comparación anual"
                title="Casos por año"
                description="Total del año y acumulado hasta la misma semana epidemiológica (SE 46)."
              />
            </div>
            <div className="p-3 sm:p-4">
              <EChart option={yearlyOption} height={320} ariaLabel={`Casos de dengue por año en ${region.name}`} />
            </div>
          </Card>

          <Card>
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Serie histórica"
                title={historyRange ? `Casos semanales ${historyRange}` : "Casos semanales"}
                description="Datos abiertos del MINSA a nivel distrito, agregados por departamento."
              />
            </div>
            {weeklyOption ? (
              <div className="p-3 sm:p-4">
                <EChart option={weeklyOption} height={320} ariaLabel={`Serie semanal de dengue en ${region.name}`} />
              </div>
            ) : (
              <div className="p-6 text-sm text-slate-500">
                Esta región no tiene registros en la serie histórica{historyRange ? ` ${historyRange}` : ""}. Puede deberse a falta de
                notificación en el dataset abierto; no implica ausencia de casos.
              </div>
            )}
          </Card>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Composición clínica"
                title={`Formas clínicas ${data.meta.year}`}
                description="Clasificación de los casos acumulados del departamento en el corte actual."
              />
            </div>
            <div className="grid gap-4 p-4 md:grid-cols-2">
              <div>
                {clinicalOption ? (
                  <EChart option={clinicalOption} height={280} ariaLabel={`Formas clínicas de dengue en ${region.name}`} />
                ) : null}
              </div>
              <div className="flex flex-col justify-center gap-3">
                {[
                  { label: "Sin signos de alarma", value: clinical?.withoutWarning ?? 0, pct: clinical?.withoutWarningPct ?? 0, color: "bg-teal-600" },
                  { label: "Con signos de alarma", value: clinical?.withWarning ?? 0, pct: clinical?.withWarningPct ?? 0, color: "bg-amber-500" },
                  { label: "Dengue grave", value: clinical?.severe ?? 0, pct: clinical?.severePct ?? 0, color: "bg-red-500" },
                ].map((row) => (
                  <div key={row.label} className="rounded-xl border border-slate-100 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span className={`h-2 w-2 rounded-full ${row.color}`} /> {row.label}
                      </span>
                      <span className="font-bold tabular-nums text-slate-900">{formatInt(row.value)}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${Math.max(1, row.pct)}%` }} />
                    </div>
                    <p className="mt-1 text-right text-[10px] text-slate-400">{formatPct(row.pct, 2)}</p>
                  </div>
                ))}
                {totalClinical === 0 ? (
                  <p className="text-sm text-slate-500">Sin casos notificados en el corte actual.</p>
                ) : null}
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <SectionHeader
              eyebrow="Perfil histórico"
              title={lastHistoryYear ? `Edad y sexo ${lastHistoryYear}` : "Edad y sexo"}
              description={
                lastHistoryYear
                  ? `Composición de los casos notificados en ${lastHistoryYear} (último año con microdatos abiertos).`
                  : "Composición de los casos notificados por año y sexo."
              }
            />
            {region.hasHistory ? (
              <>
                <div className="mt-4 space-y-2">
                  {region.demographics.ageGroups.map((row) => {
                    const max = Math.max(...region.demographics.ageGroups.map((item) => item.cases), 1);
                    return (
                      <div key={row.label}>
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>{row.label}</span>
                          <span className="font-bold text-slate-700">{formatInt(row.cases)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-slate-400" style={{ width: `${Math.max(2, (row.cases / max) * 100)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {region.demographics.sex.map((row) => (
                    <div key={row.name} className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{row.name}</p>
                      <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">{formatInt(row.value)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
                  La composición por edad y sexo de {data.meta.year} no está disponible por departamento en la fuente
                  semanal; se muestra el último año con microdatos abiertos.
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                La fuente abierta no incluye registros históricos de {formatRegionName(region.name)}. Los casos del
                corte actual sí se muestran en el resto de la ficha.
              </p>
            )}
          </Card>
        </section>

        <section className="mt-6">
          <Card>
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Detalle"
                title="Tabla anual"
                description="Casos totales y acumulados hasta la SE 46 por año."
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-bold">Año</th>
                    <th className="px-4 py-2.5 text-right font-bold">Casos totales</th>
                    <th className="px-4 py-2.5 text-right font-bold">Hasta SE 46</th>
                    <th className="px-4 py-2.5 text-right font-bold">Diferencia</th>
                  </tr>
                </thead>
                <tbody>
                  {region.yearly.map((row) => (
                    <tr key={row.year} className="border-b border-slate-50 last:border-0">
                      <td className="px-4 py-2.5 font-semibold text-slate-800">{row.year}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">{formatInt(row.cases)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">{formatInt(row.casesToWeek)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">
                        {formatInt(row.cases - row.casesToWeek)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-[11px] text-slate-400">
          <span>
            Fuente:{" "}
            <a href={meta.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 hover:underline">
              CDC Perú / MINSA
            </a>{" "}
            · Serie histórica: Plataforma Nacional de Datos Abiertos (ODC-By).
          </span>
          <Link href="/metodologia" className="font-semibold text-slate-600 hover:text-teal-700">
            Metodología
          </Link>
        </footer>
      </main>
    </div>
  );
}

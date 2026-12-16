"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Baby,
  BarChart3,
  Bug,
  ChevronRight,
  Download,
  ExternalLink,
  Info,
  LineChart as LineChartIcon,
  MapPinned,
  RefreshCw,
  ShieldAlert,
  Skull,
  SlidersHorizontal,
  Table2,
  ThermometerSun,
  TrendingUp,
  Users,
} from "lucide-react";
import type { DashboardData, Metric } from "@/lib/types";
import {
  buildAgePyramidOption,
  buildDonutOption,
  buildRankingOption,
  buildTrendOption,
  buildYearlyOption,
} from "@/lib/chart-options";
import { METRICS, rankRegions } from "@/lib/metrics";
import { formatDateEs, formatDateTimeEs, formatDecimal, formatDelta, formatInt, formatPct, pctChange } from "@/lib/format";
import { Card, SectionHeader, Badge } from "@/components/ui/card";
import { Segmented, YearPills } from "@/components/ui/segmented";
import { EChart } from "@/components/charts/echart";
import { PeruMap } from "@/components/map/peru-map";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RegionPanel } from "@/components/dashboard/region-panel";
import { RegionsTable } from "@/components/dashboard/regions-table";

const TREND_YEARS = [2021, 2022, 2023, 2024, 2025, 2026];

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>("cases");
  const [selectedUbigeo, setSelectedUbigeo] = useState<string | null>(null);
  const [trendMode, setTrendMode] = useState<"weekly" | "cumulative">("weekly");
  const [trendYears, setTrendYears] = useState<number[]>([2025, 2026]);
  const [newData, setNewData] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/dashboard.json", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`No se pudo cargar el tablero (${response.status})`);
        return response.json() as Promise<DashboardData>;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
        const fromUrl = new URLSearchParams(window.location.search).get("region");
        const valid = json.regions.find((region) => region.ubigeo === fromUrl)?.ubigeo;
        setSelectedUbigeo(valid ?? json.regions[0]?.ubigeo ?? null);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Chequeo liviano de frescura: si hay un despliegue nuevo, avisamos.
  useEffect(() => {
    if (!data) return;
    const check = async () => {
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        if (!response.ok) return;
        const health = (await response.json()) as { generatedAt?: string };
        if (health.generatedAt && health.generatedAt !== data.meta.generatedAt) {
          setNewData(true);
        }
      } catch {
        // Silencioso: no interrumpimos la lectura por un chequeo de frescura.
      }
    };
    const timer = window.setInterval(check, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [data]);

  const selectRegion = (ubigeo: string) => {
    setSelectedUbigeo(ubigeo);
    const url = new URL(window.location.href);
    url.searchParams.set("region", ubigeo);
    window.history.replaceState({}, "", url);
  };

  const selectedRegion = data?.regions.find((region) => region.ubigeo === selectedUbigeo) ?? null;
  const ranking = useMemo(
    () => (data ? rankRegions(data.regions, metric) : []),
    [data, metric],
  );
  const selectedRank = ranking.find((item) => item.region.ubigeo === selectedUbigeo)?.rank ?? 0;

  const trendOption = useMemo(
    () => (data ? buildTrendOption(data.national, trendYears, trendMode) : null),
    [data, trendYears, trendMode],
  );
  const rankingOption = useMemo(
    () => (data ? buildRankingOption(data.regions, metric) : null),
    [data, metric],
  );
  const pyramidOption = useMemo(
    () => (data ? buildAgePyramidOption(data.national.agePyramid) : null),
    [data],
  );
  const clinicalOption = useMemo(
    () =>
      data
        ? buildDonutOption(
            [
              { name: "Sin signos de alarma", value: data.national.latest.withoutWarning },
              { name: "Con signos de alarma", value: data.national.latest.withWarning },
              { name: "Dengue grave", value: data.national.latest.severe },
            ],
            ["#0f766e", "#f59e0b", "#dc2626"],
          )
        : null,
    [data],
  );
  const yearlyOption = useMemo(
    () => (data ? buildYearlyOption(data.national) : null),
    [data],
  );

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4">
        <Card className="w-full p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" aria-hidden />
          <h1 className="mt-4 text-xl font-bold text-slate-900">No se pudieron cargar los datos</h1>
          <p className="mt-2 text-sm text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Reintentar
          </button>
        </Card>
      </main>
    );
  }

  if (!data) return <DashboardSkeleton />;

  const { meta, national, regions } = data;
  const prev = national.yearly.find((row) => row.year === meta.year - 1);
  const casesDelta = prev ? pctChange(national.latest.cases, prev.casesToWeek) : null;
  const deathsDelta = prev ? pctChange(national.latest.deaths, prev.deathsToWeek) : null;
  const incidenceDelta = prev ? pctChange(national.latest.incidence, prev.incidenceToWeek) : null;
  const fatalityDelta = prev ? national.latest.fatality - prev.fatalityToWeek : null;

  const toggleYear = (year: number) => {
    setTrendYears((current) => {
      if (current.includes(year)) {
        return current.length > 1 ? current.filter((item) => item !== year) : current;
      }
      return [...current, year].sort((a, b) => a - b).slice(-4);
    });
  };

  const changeTrendMode = (mode: "weekly" | "cumulative") => {
    setTrendMode(mode);
    if (mode === "cumulative") {
      setTrendYears((current) => {
        const valid = current.filter((year) => year >= 2023);
        return valid.length > 0 ? valid : [2025, 2026];
      });
    }
  };

  const availableTrendYears = trendMode === "cumulative" ? TREND_YEARS.filter((year) => year >= 2023) : TREND_YEARS;

  return (
    <div className="min-h-screen bg-[#f4f7f6]">
      <header className="relative overflow-hidden bg-[#082f2b] text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(900px 420px at 15% -10%, rgba(45,212,191,.28), transparent 60%), radial-gradient(700px 380px at 95% 0%, rgba(14,165,233,.18), transparent 55%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-28 pt-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-300/15 ring-1 ring-teal-200/25">
                <Bug className="h-5 w-5 text-teal-200" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-extrabold tracking-tight">Radar Dengue</span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.28em] text-teal-200/70">
                  Perú
                </span>
              </span>
            </Link>

            <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 text-[11px] font-semibold text-teal-50/80 md:flex">
              {[
                ["#mapa", "Mapa"],
                ["#tendencias", "Tendencias"],
                ["#perfil", "Edad y sexo"],
                ["#datos", "Datos"],
              ].map(([href, label]) => (
                <a key={href} href={href} className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white">
                  {label}
                </a>
              ))}
              <Link href="/metodologia" className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white">
                Metodología
              </Link>
            </nav>

            <a
              href={meta.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-teal-50/90 transition-colors hover:bg-white/10"
            >
              Fuente oficial
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </div>

          <nav
            aria-label="Secciones del tablero"
            className="-mx-1 mt-4 flex gap-1 overflow-x-auto pb-1 text-[11px] font-semibold text-teal-50/80 md:hidden"
          >
            {[
              ["#mapa", "Mapa"],
              ["#tendencias", "Tendencias"],
              ["#perfil", "Edad y sexo"],
              ["#datos", "Datos"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
              >
                {label}
              </a>
            ))}
            <Link
              href="/metodologia"
              className="whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
            >
              Metodología
            </Link>
          </nav>

          <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-200/20 bg-teal-300/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-teal-100">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                </span>
                Vigilancia epidemiológica · actualización semanal
              </span>
              <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                Dengue en el Perú,
                <span className="block text-teal-200">región por región.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-teal-50/75 sm:text-base">
                Casos confirmados y probables, incidencia, defunciones y tendencia semanal.
                Explora el mapa, compara departamentos y descarga los datos oficiales.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <a
                  href="#mapa"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-300 px-4 py-2.5 text-xs font-extrabold text-teal-950 transition-colors hover:bg-teal-200"
                >
                  <MapPinned className="h-3.5 w-3.5" aria-hidden /> Explorar el mapa
                </a>
                <a
                  href="#datos"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/10"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden /> Descargar datos
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 shadow-2xl shadow-black/10 backdrop-blur">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-200/80">
                  Corte actual
                </span>
                <Badge tone="green" className="border-0 bg-emerald-300/20 text-emerald-50 ring-emerald-200/30">
                  Último corte
                </Badge>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight">
                SE {meta.week} · {meta.year}
              </p>
              <p className="mt-0.5 text-sm text-teal-100/75">Corte al {formatDateEs(meta.cutoffDate)}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-teal-200/60">
                    Casos en la semana
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums">
                    {formatInt(national.latest.currentWeekCases)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-teal-200/60">
                    Defunciones
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold tabular-nums">
                    {formatInt(national.latest.deaths)}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-teal-100/50">
                Procesado {formatDateTimeEs(meta.generatedAt)} · Fuente: CDC Perú / MINSA
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-20 lg:px-8">
        <section className="relative z-10 -mt-16 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Indicadores nacionales">
          <KpiCard
            label="Casos acumulados"
            value={formatInt(national.latest.cases)}
            icon={Users}
            accent="teal"
            delta={{ value: formatDelta(casesDelta), direction: casesDelta !== null && casesDelta >= 0 ? "up" : "down", good: false }}
            hint="vs. SE 2025"
          />
          <KpiCard
            label="Confirmados"
            value={formatInt(national.latest.confirmed)}
            icon={Activity}
            accent="sky"
            hint={`${formatDecimal((national.latest.confirmed / national.latest.cases) * 100, 1)}% del total`}
          />
          <KpiCard
            label="Probables"
            value={formatInt(national.latest.probable)}
            icon={ThermometerSun}
            accent="amber"
            hint={`${formatDecimal((national.latest.probable / national.latest.cases) * 100, 1)}% del total`}
          />
          <KpiCard
            label="Defunciones"
            value={formatInt(national.latest.deaths)}
            icon={Skull}
            accent="red"
            delta={{ value: formatDelta(deathsDelta), direction: deathsDelta !== null && deathsDelta >= 0 ? "up" : "down", good: false }}
            hint="vs. SE 2025"
          />
          <KpiCard
            label="Incidencia"
            value={formatDecimal(national.latest.incidence, 1)}
            suffix="x100k"
            icon={TrendingUp}
            accent="violet"
            delta={{ value: formatDelta(incidenceDelta), direction: incidenceDelta !== null && incidenceDelta >= 0 ? "up" : "down", good: false }}
            hint="vs. SE 2025"
          />
          <KpiCard
            label="Letalidad"
            value={formatDecimal(national.latest.fatality, 2)}
            suffix="%"
            icon={ShieldAlert}
            accent="slate"
            delta={
              fatalityDelta === null
                ? undefined
                : {
                    value: `${fatalityDelta > 0 ? "+" : ""}${formatDecimal(fatalityDelta, 2)} pp`,
                    direction: fatalityDelta > 0 ? "up" : fatalityDelta < 0 ? "down" : "flat",
                    good: fatalityDelta <= 0,
                  }
            }
            hint="vs. SE 2025"
          />
        </section>

        <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
            Ver el mapa y el ranking por
          </div>
          <Segmented
            ariaLabel="Indicador del mapa"
            value={metric}
            onChange={(value) => setMetric(value)}
            options={[
              { value: "cases", label: "Casos" },
              { value: "incidence", label: "Incidencia" },
              { value: "deaths", label: "Defunciones" },
              { value: "fatality", label: "Letalidad" },
            ]}
          />
          <p className="hidden text-[11px] text-slate-400 sm:block">
            {METRICS[metric].description}
          </p>
        </section>

        <section id="mapa" className="mt-6 grid scroll-mt-6 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Distribución geográfica"
                title="Mapa del dengue por departamento"
                description="Selecciona una región para filtrar el tablero. El color representa el indicador elegido."
              />
              <Badge tone="teal">
                <MapPinned className="h-3 w-3" aria-hidden />
                {regions.length} regiones
              </Badge>
            </div>
            <div className="p-3 sm:p-4">
              <PeruMap
                data={data}
                metric={metric}
                selectedUbigeo={selectedUbigeo}
                onSelect={selectRegion}
                height={500}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-[10px] text-slate-400">
              <span>Fuente: Sala Situacional de Enfermedades Metaxénicas — CDC Perú.</span>
              <span>La escala de color se calcula con cuantiles de las 25 regiones.</span>
            </div>
          </Card>

          <Card className="p-5">
            {selectedRegion ? (
              <RegionPanel region={selectedRegion} rank={selectedRank} totalRegions={regions.length} />
            ) : (
              <p className="text-sm text-slate-500">Selecciona una región en el mapa.</p>
            )}
          </Card>
        </section>

        <section id="tendencias" className="mt-6 grid scroll-mt-6 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Serie epidemiológica"
                title="Tendencia nacional del dengue"
                description="Compara la evolución semanal o acumulada entre años. 2026 se destaca en verde."
              />
              <div className="flex flex-col items-end gap-2">
                <Segmented
                  ariaLabel="Modo de tendencia"
                  value={trendMode}
                  onChange={changeTrendMode}
                  options={[
                    { value: "weekly", label: "Semanal" },
                    { value: "cumulative", label: "Acumulado" },
                  ]}
                />
                <YearPills years={availableTrendYears} selected={trendYears} onToggle={toggleYear} />
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {trendOption ? (
                <EChart option={trendOption} height={340} ariaLabel="Tendencia semanal del dengue en el Perú" />
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 px-4 py-3 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <LineChartIcon className="h-3 w-3" aria-hidden /> Semana epidemiológica de inicio de síntomas
              </span>
              <span>SE {meta.week}: {formatInt(national.latest.currentWeekCases)} casos</span>
            </div>
          </Card>

          <Card>
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Ranking"
                title="Regiones más afectadas"
                description={`Top 10 por ${METRICS[metric].short.toLowerCase()}.`}
              />
            </div>
            <div className="p-3">
              {rankingOption ? (
                <EChart option={rankingOption} height={340} ariaLabel="Ranking de regiones por casos de dengue" />
              ) : null}
            </div>
          </Card>
        </section>

        <section id="perfil" className="mt-6 grid scroll-mt-6 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Perfil de los casos"
                title="Edad y sexo"
                description="Distribución nacional de casos acumulados 2026 por quinquenios de edad."
              />
              <div className="flex gap-2 text-[10px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2 py-1 font-semibold text-pink-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-pink-500" /> Femenino
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-1 font-semibold text-sky-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> Masculino
                </span>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {pyramidOption ? (
                <EChart option={pyramidOption} height={360} ariaLabel="Pirámide de edad y sexo de los casos de dengue" />
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4">
              <div className="rounded-xl bg-pink-50/70 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-pink-700">Femenino</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">
                  {formatInt(national.sex.find((item) => item.name === "Femenino")?.value ?? 0)}
                </p>
                <p className="text-[10px] text-slate-400">
                  {formatPct(
                    ((national.sex.find((item) => item.name === "Femenino")?.value ?? 0) / national.latest.cases) * 100,
                    1,
                  )}{" "}
                  del total
                </p>
              </div>
              <div className="rounded-xl bg-sky-50/70 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-700">Masculino</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900">
                  {formatInt(national.sex.find((item) => item.name === "Masculino")?.value ?? 0)}
                </p>
                <p className="text-[10px] text-slate-400">
                  {formatPct(
                    ((national.sex.find((item) => item.name === "Masculino")?.value ?? 0) / national.latest.cases) * 100,
                    1,
                  )}{" "}
                  del total
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Gravedad"
                title="Formas clínicas"
                description="Composición de los casos acumulados 2026."
              />
            </div>
            <div className="p-3">
              {clinicalOption ? (
                <EChart option={clinicalOption} height={300} ariaLabel="Distribución de casos por forma clínica" />
              ) : null}
            </div>
            <div className="space-y-2 border-t border-slate-100 p-4 text-[11px]">
              {[
                { label: "Sin signos de alarma", value: national.latest.withoutWarning, color: "bg-teal-600" },
                { label: "Con signos de alarma", value: national.latest.withWarning, color: "bg-amber-500" },
                { label: "Dengue grave", value: national.latest.severe, color: "bg-red-500" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className={`h-1.5 w-1.5 rounded-full ${row.color}`} /> {row.label}
                  </span>
                  <span className="font-bold tabular-nums text-slate-800">
                    {formatInt(row.value)}{" "}
                    <span className="font-medium text-slate-400">
                      ({formatPct((row.value / national.latest.cases) * 100, 1)})
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Comparación anual"
                title="Casos y defunciones por año"
                description={`Casos notificados y defunciones acumuladas. ${meta.year} corresponde al corte de la SE ${meta.week}.`}
              />
            </div>
            <div className="p-3 sm:p-4">
              {yearlyOption ? (
                <EChart option={yearlyOption} height={320} ariaLabel="Casos y defunciones por año" />
              ) : null}
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-100">
                <Info className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cómo leer</p>
                <p className="text-sm font-bold text-slate-900">Datos semanales, no en tiempo real</p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              La fuente oficial publica la sala situacional de forma <strong className="text-slate-700">semanal</strong>.
              Por eso este tablero muestra la fecha de corte y se actualiza automáticamente cada semana.
            </p>
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500">
              <p className="flex items-center justify-between">
                <span>Corte actual</span>
                <strong className="text-slate-800">SE {meta.week} · {meta.cutoffDate}</strong>
              </p>
              <p className="mt-1 flex items-center justify-between">
                <span>Última carga</span>
                <strong className="text-slate-800">{formatDateTimeEs(meta.generatedAt)}</strong>
              </p>
              <p className="mt-1 flex items-center justify-between">
                <span>Fuente</span>
                <a href={meta.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 hover:underline">
                  CDC Perú <ArrowUpRight className="inline h-3 w-3" aria-hidden />
                </a>
              </p>
            </div>
            <Link
              href="/metodologia"
              className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline"
            >
              Leer la metodología <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </Card>
        </section>

        <section id="datos" className="mt-6 scroll-mt-6">
          <Card>
            <div className="border-b border-slate-100 p-4">
              <SectionHeader
                eyebrow="Datos abiertos"
                title="Tabla por departamento"
                description="Ordena, busca y descarga los datos del corte actual. Haz clic en una fila para seleccionar la región."
                action={
                  <div className="flex gap-1.5 text-[10px] text-slate-400">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1">
                      <Table2 className="h-3 w-3" aria-hidden /> 25 regiones
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1">
                      <BarChart3 className="h-3 w-3" aria-hidden /> {formatInt(national.latest.cases)} casos
                    </span>
                  </div>
                }
              />
            </div>
            <RegionsTable
              regions={regions}
              selectedUbigeo={selectedUbigeo}
              onSelect={selectRegion}
              cutoff={meta.cutoffDate}
            />
          </Card>
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-6 text-[11px] leading-relaxed text-slate-400">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-semibold text-slate-600">Fuentes y licencia</p>
              <p className="mt-1">
                Datos actuales:{" "}
                <a href={meta.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 hover:underline">
                  Sala Situacional de Enfermedades Metaxénicas (CDC Perú / MINSA)
                </a>
                . Serie histórica:{" "}
                <a href={meta.historyUrl} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 hover:underline">
                  Plataforma Nacional de Datos Abiertos
                </a>{" "}
                (licencia ODC-By). Población: {meta.populationSource}.
              </p>
              <p className="mt-2">{meta.disclaimer}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/metodologia" className="font-semibold text-slate-600 hover:text-teal-700">
                Metodología
              </Link>
              <a href="/data/casos-2026.csv" download className="font-semibold text-slate-600 hover:text-teal-700">
                CSV
              </a>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
                <Baby className="h-3 w-3" aria-hidden /> Datos abiertos
              </span>
            </div>
          </div>
        </footer>
      </main>

      {newData ? (
        <div className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-white px-4 py-3 shadow-2xl shadow-teal-900/10">
          <div className="flex items-center gap-2 text-xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-600" />
            </span>
            <span className="font-semibold text-slate-700">Hay una actualización disponible</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-teal-800"
            >
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => setNewData(false)}
              aria-label="Descartar aviso"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              ✕
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-[#f4f7f6]">
      <div className="h-[420px] bg-[#082f2b]" />
      <main className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="-mt-16 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl bg-white shadow-sm" />
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="h-[620px] animate-pulse rounded-2xl bg-white shadow-sm lg:col-span-2" />
          <div className="h-[620px] animate-pulse rounded-2xl bg-white shadow-sm" />
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-xs font-semibold text-slate-400">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden /> Cargando datos oficiales…
        </p>
      </main>
    </div>
  );
}

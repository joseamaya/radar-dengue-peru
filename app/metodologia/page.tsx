import Link from "next/link";
import { ArrowLeft, BookOpen, Database, ExternalLink, Info, ShieldCheck } from "lucide-react";
import dashboardData from "@/public/data/dashboard.json";
import type { DashboardData } from "@/lib/types";
import { historyCoverage, regionsWithoutHistory } from "@/lib/coverage";
import { formatList, formatRegionName } from "@/lib/format";
import { Card, SectionHeader } from "@/components/ui/card";

const data = dashboardData as unknown as DashboardData;
const coverage = historyCoverage(data.regions);
const missingHistory = regionsWithoutHistory(data.regions).map((region) =>
  formatRegionName(region.name),
);
const historyCoverageText = missingHistory.length
  ? `El histórico abierto cubre ${coverage.withHistory} de ${coverage.total} regiones; no incluye ${formatList(missingHistory)}. Se muestran como 'sin histórico', no como cero casos.`
  : `El histórico abierto cubre las ${coverage.total} regiones.`;

export const metadata = {
  title: "Metodología y fuentes | Radar Dengue Perú",
  description:
    "Cómo se construyen los datos del tablero de dengue: fuentes oficiales, definiciones, cálculos y limitaciones.",
  alternates: { canonical: "/metodologia" },
};

const sources = [
  {
    name: "Sala Situacional de Enfermedades Metaxénicas",
    org: "CDC Perú / MINSA",
    detail:
      "Datos semanales de casos, defunciones, formas clínicas, edad y sexo. El tablero toma el corte más reciente disponible.",
    url: "https://app7.dge.gob.pe/maps2/shiny_metaxenicas_web/",
  },
  {
    name: "Vigilancia Epidemiológica de dengue",
    org: "Plataforma Nacional de Datos Abiertos",
    detail:
      "Microdatos históricos 2000–2025 por departamento, provincia, distrito, edad y sexo. Se usa para las series semanales y el perfil demográfico.",
    url: "https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue",
  },
  {
    name: "Población por departamentos 2024",
    org: "INEI",
    detail:
      "Población estimada por departamento para el cálculo de incidencia por 100 mil habitantes.",
    url: "https://www.inei.gob.pe/estadisticas/indice-tematico/population/",
  },
];

export default function MethodologyPage() {
  return (
    <div className="min-h-screen bg-[#f4f7f6]">
      <header className="relative overflow-hidden bg-[#082f2b] text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(700px 320px at 10% -10%, rgba(45,212,191,.24), transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-5xl px-4 py-8 lg:px-8">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-teal-100/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Volver al tablero
          </Link>
          <div className="mt-8 flex items-start gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-300/15 ring-1 ring-teal-200/25">
              <BookOpen className="h-5 w-5 text-teal-200" aria-hidden />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-200/70">Documentación</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Metodología y fuentes</h1>
              <p className="mt-2 max-w-2xl text-sm text-teal-50/70">
                Transparencia total sobre de dónde salen los datos, cómo se transforman y qué no se puede
                concluir con ellos.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 lg:px-8">
        <Card className="p-5">
          <SectionHeader
            eyebrow="Fuentes"
            title="Datos oficiales y abiertos"
            description="Todas las cifras provienen de registros públicos del sector salud. No se usan estimaciones propias de casos."
          />
          <div className="mt-4 grid gap-3">
            {sources.map((source) => (
              <a
                key={source.name}
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-start gap-3 rounded-xl border border-slate-100 p-4 transition-colors hover:border-teal-200 hover:bg-teal-50/30"
              >
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-teal-100 group-hover:text-teal-700">
                  <Database className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{source.name}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                      {source.org}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-slate-500">{source.detail}</span>
                </span>
                <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-teal-600" aria-hidden />
              </a>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="p-5">
            <SectionHeader eyebrow="Definiciones" title="Qué mide cada indicador" />
            <dl className="mt-4 space-y-3 text-xs leading-relaxed">
              {[
                ["Caso", "Notificación de dengue al sistema de vigilancia. El tablero suma confirmados y probables, siguiendo la convención de la sala situacional."],
                ["Confirmado", "Caso con resultado de laboratorio positivo o criterio clínico-epidemiológico confirmado."],
                ["Probable", "Caso compatible con dengue sin confirmación de laboratorio."],
                ["Incidencia", "Casos por cada 100 mil habitantes. Se calcula con población INEI 2024."],
                ["Letalidad", "Defunciones divididas entre casos notificados, expresada en porcentaje."],
                ["Semana epidemiológica", "Semana de inicio de síntomas. La fuente publica por semana epidemiológica (SE)."],
              ].map(([term, definition]) => (
                <div key={term}>
                  <dt className="font-bold text-slate-800">{term}</dt>
                  <dd className="mt-0.5 text-slate-500">{definition}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="p-5">
            <SectionHeader eyebrow="Procesamiento" title="Cómo se construye el tablero" />
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-slate-500">
              <li className="flex gap-2">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-50 text-[10px] font-bold text-teal-700">1</span>
                <span>Un proceso automático consulta la sala situacional y descarga el corte semanal más reciente.</span>
              </li>
              <li className="flex gap-2">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-50 text-[10px] font-bold text-teal-700">2</span>
                <span>Se descarga el CSV histórico de Datos Abiertos y se agrega por departamento y semana epidemiológica.</span>
              </li>
              <li className="flex gap-2">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-50 text-[10px] font-bold text-teal-700">3</span>
                <span>Se normalizan nombres y ubigeos, se calculan tasas y se validan los totales contra la fuente.</span>
              </li>
              <li className="flex gap-2">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-50 text-[10px] font-bold text-teal-700">4</span>
                <span>El resultado se publica como archivos JSON/CSV y el sitio se reconstruye automáticamente.</span>
              </li>
            </ol>
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800">
              <strong>Actualización semanal, no en tiempo real.</strong> La fuente oficial no publica un flujo
              continuo ni una API en vivo. El tablero muestra siempre la fecha y semana de corte.
            </div>
          </Card>
        </div>

        <Card className="p-5">
          <SectionHeader
            eyebrow="Limitaciones"
            title="Qué no se puede concluir"
            description="Leer los datos con contexto evita interpretaciones erróneas."
          />
          <ul className="mt-4 grid gap-2 text-xs leading-relaxed text-slate-500 sm:grid-cols-2">
            {[
              "Los datos son provisionales y pueden ser corregidos o reclasificados por el MINSA.",
              "Un caso notificado no equivale a una persona única: el dataset histórico no permite deduplicar.",
              "Las semanas sin registros no se rellenan con cero; pueden reflejar subnotificación.",
              "La incidencia usa población INEI 2024 y puede diferir levemente de la publicada por el CDC.",
              `La composición por edad y sexo de ${data.meta.year} no está desagregada por departamento en la fuente semanal.`,
              historyCoverageText,
              "El tablero no es una herramienta de diagnóstico ni de predicción epidemiológica.",
            ].map((item) => (
              <li key={item} className="flex gap-2 rounded-lg bg-slate-50 p-3">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
              <ShieldCheck className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Licencia y atribución</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Los datos históricos se distribuyen bajo licencia{" "}
                <a
                  href="https://opendatacommons.org/licenses/by/1-0/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-teal-700 hover:underline"
                >
                  Open Data Commons Attribution (ODC-By)
                </a>
                . Al reutilizarlos, atribuye a Ministerio de Salud del Perú / CDC Perú y a la Plataforma
                Nacional de Datos Abiertos. Este sitio no representa un servicio oficial del Estado peruano.
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Si encuentras una discrepancia con la fuente oficial, prevalece la fuente oficial.
              </p>
            </div>
          </div>
        </Card>

        <div className="flex justify-between border-t border-slate-200 pt-5 text-[11px] text-slate-400">
          <Link href="/" className="font-semibold text-teal-700 hover:underline">
            ← Volver al tablero
          </Link>
          <span>Radar Dengue Perú · datos abiertos</span>
        </div>
      </main>
    </div>
  );
}

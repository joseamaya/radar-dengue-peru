import type { Metric, Region } from "./types";

export const METRICS: Record<
  Metric,
  { label: string; short: string; suffix?: string; description: string; decimals: number }
> = {
  cases: {
    label: "Casos acumulados",
    short: "Casos",
    description: "Confirmados + probables notificados en el corte actual",
    decimals: 0,
  },
  incidence: {
    label: "Incidencia",
    short: "Incidencia",
    suffix: "x 100 mil hab.",
    description: "Casos por 100 mil habitantes (población INEI 2024)",
    decimals: 1,
  },
  deaths: {
    label: "Defunciones",
    short: "Defunciones",
    description: "Defunciones acumuladas relacionadas y en investigación",
    decimals: 0,
  },
  fatality: {
    label: "Letalidad",
    short: "Letalidad",
    suffix: "%",
    description: "Defunciones / casos notificados",
    decimals: 2,
  },
};

export function metricValue(region: Region, metric: Metric): number {
  switch (metric) {
    case "cases":
      return region.latest.cases;
    case "incidence":
      return region.latest.incidence ?? 0;
    case "deaths":
      return region.latest.deaths ?? 0;
    case "fatality":
      return region.latest.fatality ?? 0;
  }
}

export function metricLabel(metric: Metric): string {
  return METRICS[metric].label;
}

/** Escala de color secuencial (verde -> ámbar -> rojo). */
export const CHOROPLETH_COLORS = [
  "#e7f5ef",
  "#c6e9d9",
  "#9ed8bd",
  "#f6d98b",
  "#f0b45c",
  "#e07a3f",
  "#c2412d",
];

export function quantileThresholds(values: number[], bins = 6): number[] {
  const sorted = [...values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return [];

  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (max === min) return [];

  const raw: number[] = [];
  for (let i = 1; i <= bins; i += 1) {
    const pos = (i / (bins + 1)) * (sorted.length - 1);
    const low = Math.floor(pos);
    const high = Math.ceil(pos);
    const value = sorted[low] + (sorted[high] - sorted[low]) * (pos - low);
    raw.push(Number(value.toFixed(2)));
  }

  // MapLibre exige umbrales estrictamente crecientes. Con muchas regiones en
  // cero (defunciones, letalidad) los cuantiles se repiten; nos quedamos con
  // los valores únicos y, si quedan muy pocos, usamos una escala lineal.
  const unique = Array.from(new Set(raw))
    .filter((value) => value > min && value < max)
    .sort((a, b) => a - b);
  if (unique.length >= 2) return unique;

  return Array.from({ length: bins }, (_, index) =>
    Number((min + ((max - min) * (index + 1)) / (bins + 1)).toFixed(2)),
  );
}

export function colorForValue(value: number, thresholds: number[]): string {
  let index = 0;
  for (let i = 0; i < thresholds.length; i += 1) {
    if (value >= thresholds[i]) index = i + 1;
  }
  return CHOROPLETH_COLORS[Math.min(index, CHOROPLETH_COLORS.length - 1)];
}

export function buildMapExpression(
  values: Record<string, number>,
  thresholds: number[],
): unknown[] {
  const steps: unknown[] = ["step", ["coalesce", ["feature-state", "value"], 0], CHOROPLETH_COLORS[0]];
  thresholds.forEach((threshold, i) => {
    steps.push(threshold, CHOROPLETH_COLORS[Math.min(i + 1, CHOROPLETH_COLORS.length - 1)]);
  });
  return steps;
}

export function rankRegions(regions: Region[], metric: Metric) {
  return [...regions]
    .sort((a, b) => metricValue(b, metric) - metricValue(a, metric))
    .map((region, index) => ({ region, rank: index + 1, value: metricValue(region, metric) }));
}

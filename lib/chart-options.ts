import type { EChartsOption } from "echarts";
import type { Metric, National, Region } from "./types";
import { METRICS, metricValue } from "./metrics";
import { formatCompact, formatDecimal, formatInt } from "./format";

const FONT = "Inter, ui-sans-serif, system-ui, sans-serif";
const AXIS = "#64748b";
const GRID_LINE = "#e2e8f0";

const YEAR_COLORS: Record<number, string> = {
  2018: "#cbd5e1",
  2019: "#94a3b8",
  2020: "#a5b4fc",
  2021: "#93c5fd",
  2022: "#60a5fa",
  2023: "#fbbf24",
  2024: "#f97316",
  2025: "#0ea5e9",
  2026: "#0f766e",
};

const baseText = { fontFamily: FONT, color: "#334155" };

/** Color de una serie anual; el año del corte se destaca. */
function yearColor(year: number, currentYear: number): string {
  if (year === currentYear) return "#0f766e";
  return YEAR_COLORS[year] ?? "#94a3b8";
}

function latestYear(years: number[]): number {
  return years.length ? Math.max(...years) : 0;
}

function tooltipStyle() {
  return {
    backgroundColor: "#0f172a",
    borderWidth: 0,
    padding: [10, 12],
    textStyle: { color: "#f8fafc", fontSize: 12, fontFamily: FONT },
    extraCssText: "border-radius:12px;box-shadow:0 12px 30px rgba(15,23,42,.25);",
  };
}

export function buildTrendOption(
  national: National,
  years: number[],
  mode: "weekly" | "cumulative",
): EChartsOption {
  const weeks = Array.from({ length: 53 }, (_, i) => i + 1);
  const currentYear = latestYear([
    ...national.weekly.map((row) => row.year),
    ...national.cumulativeWeekly.map((row) => row.year),
  ]);
  const series =
    mode === "weekly"
      ? years.map((year) => {
          const map = new Map(
            national.weekly.filter((row) => row.year === year).map((row) => [row.week, row.cases]),
          );
          return {
            name: String(year),
            type: "line" as const,
            smooth: true,
            showSymbol: false,
            symbol: "circle",
            symbolSize: 5,
            data: weeks.map((week) => map.get(week) ?? null),
            lineStyle: { width: year === currentYear ? 3.2 : 1.8, color: yearColor(year, currentYear) },
            itemStyle: { color: yearColor(year, currentYear) },
            areaStyle:
              year === currentYear
                ? {
                    color: {
                      type: "linear" as const,
                      x: 0,
                      y: 0,
                      x2: 0,
                      y2: 1,
                      colorStops: [
                        { offset: 0, color: "rgba(15,118,110,.28)" },
                        { offset: 1, color: "rgba(15,118,110,.02)" },
                      ],
                    },
                  }
                : undefined,
            emphasis: { focus: "series" as const },
          };
        })
      : years
          .filter((year) => year >= 2023)
          .map((year) => {
            const map = new Map(
              national.cumulativeWeekly
                .filter((row) => row.year === year)
                .map((row) => [row.week, row.cases]),
            );
            return {
              name: String(year),
              type: "line" as const,
              smooth: true,
              showSymbol: false,
              data: weeks.map((week) => map.get(week) ?? null),
              lineStyle: { width: year === currentYear ? 3.2 : 1.8, color: yearColor(year, currentYear) },
              itemStyle: { color: yearColor(year, currentYear) },
              areaStyle:
                year === currentYear
                  ? {
                      color: {
                        type: "linear" as const,
                        x: 0,
                        y: 0,
                        x2: 0,
                        y2: 1,
                        colorStops: [
                          { offset: 0, color: "rgba(15,118,110,.28)" },
                          { offset: 1, color: "rgba(15,118,110,.02)" },
                        ],
                      },
                    }
                  : undefined,
              emphasis: { focus: "series" as const },
            };
          });

  return {
    textStyle: baseText,
    color: years.map((year) => yearColor(year, currentYear)),
    tooltip: {
      trigger: "axis",
      ...tooltipStyle(),
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const first = list[0] as { axisValue?: string };
        const week = first?.axisValue ?? "";
        const rows = list
          .map((item) => {
            const p = item as { marker?: string; seriesName?: string; value?: number | null };
            if (p.value === null || p.value === undefined) return "";
            return `<div style="display:flex;justify-content:space-between;gap:18px;line-height:1.7">
              <span>${p.marker ?? ""}${p.seriesName}</span>
              <strong>${formatInt(Number(p.value))}</strong>
            </div>`;
          })
          .filter(Boolean)
          .join("");
        return `<div style="min-width:150px"><div style="font-weight:700;margin-bottom:4px">SE ${week}</div>${rows}</div>`;
      },
    },
    legend: {
      top: 0,
      right: 0,
      icon: "roundRect",
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 12,
      textStyle: { ...baseText, fontSize: 11 },
      selectedMode: true,
    },
    grid: { left: 6, right: 16, top: 38, bottom: 8, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: weeks,
      axisLine: { lineStyle: { color: GRID_LINE } },
      axisTick: { show: false },
      axisLabel: {
        color: AXIS,
        fontSize: 10,
        interval: 4,
        formatter: (value: string) => `SE ${value}`,
      },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: AXIS, fontSize: 10, formatter: (value: number) => formatCompact(value) },
      splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
    },
    series,
  };
}

export function buildRankingOption(regions: Region[], metric: Metric): EChartsOption {
  const top = [...regions]
    .sort((a, b) => metricValue(b, metric) - metricValue(a, metric))
    .slice(0, 10)
    .reverse();
  const max = Math.max(...top.map((r) => metricValue(r, metric)), 1);

  return {
    textStyle: baseText,
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      ...tooltipStyle(),
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const p = list[0] as { name?: string; value?: number };
        return `<div style="font-weight:700;margin-bottom:2px">${p.name}</div>
          <div>${METRICS[metric].label}: <strong>${formatDecimal(Number(p.value), METRICS[metric].decimals)}${METRICS[metric].suffix ? ` ${METRICS[metric].suffix}` : ""}</strong></div>`;
      },
    },
    grid: { left: 6, right: 46, top: 8, bottom: 8, containLabel: true },
    xAxis: {
      type: "value",
      max,
      axisLabel: { color: AXIS, fontSize: 10, formatter: (value: number) => formatCompact(value) },
      splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
    },
    yAxis: {
      type: "category",
      data: top.map((r) => r.name),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: "#334155", fontSize: 11, fontWeight: 600 },
    },
    series: [
      {
        type: "bar",
        data: top.map((region) => ({
          value: metricValue(region, metric),
          itemStyle: {
            borderRadius: [0, 6, 6, 0],
            color: {
              type: "linear" as const,
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: "#99f6e4" },
                { offset: 1, color: "#0f766e" },
              ],
            },
          },
        })),
        barWidth: 14,
        label: {
          show: true,
          position: "right",
          color: "#0f172a",
          fontSize: 11,
          fontWeight: 700,
          formatter: (params: unknown) => {
            const p = params as { value?: unknown };
            return formatDecimal(Number(p.value ?? 0), METRICS[metric].decimals);
          },
        },
      },
    ],
  };
}

export function buildAgePyramidOption(rows: { label: string; female: number; male: number }[]): EChartsOption {
  return {
    textStyle: baseText,
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      ...tooltipStyle(),
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const label = (list[0] as { name?: string })?.name ?? "";
        const rowsHtml = list
          .map((item) => {
            const p = item as { marker?: string; seriesName?: string; value?: number };
            return `<div style="display:flex;justify-content:space-between;gap:18px">
              <span>${p.marker ?? ""}${p.seriesName}</span><strong>${formatInt(Math.abs(Number(p.value ?? 0)))}</strong>
            </div>`;
          })
          .join("");
        return `<div style="min-width:140px"><div style="font-weight:700;margin-bottom:4px">${label}</div>${rowsHtml}</div>`;
      },
    },
    legend: {
      top: 0,
      right: 0,
      icon: "roundRect",
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { ...baseText, fontSize: 11 },
    },
    grid: { left: 6, right: 12, top: 34, bottom: 8, containLabel: true },
    xAxis: {
      type: "value",
      axisLabel: {
        color: AXIS,
        fontSize: 10,
        formatter: (value: number) => formatCompact(Math.abs(value)),
      },
      splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
    },
    yAxis: {
      type: "category",
      data: rows.map((r) => r.label),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: AXIS, fontSize: 10 },
    },
    series: [
      {
        name: "Femenino",
        type: "bar",
        stack: "total",
        barWidth: 9,
        data: rows.map((r) => -Math.abs(r.female)),
        itemStyle: { color: "#db2777", borderRadius: [4, 0, 0, 4] },
      },
      {
        name: "Masculino",
        type: "bar",
        stack: "total",
        barWidth: 9,
        data: rows.map((r) => Math.abs(r.male)),
        itemStyle: { color: "#0ea5e9", borderRadius: [0, 4, 4, 0] },
      },
    ],
  };
}

export function buildDonutOption(
  rows: { name: string; value: number }[],
  colors: string[],
): EChartsOption {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return {
    textStyle: baseText,
    color: colors,
    tooltip: {
      trigger: "item",
      ...tooltipStyle(),
      formatter: (params: unknown) => {
        const p = params as { marker?: string; name?: string; value?: number; percent?: number };
        return `<div>${p.marker ?? ""}<strong>${p.name}</strong><br/>${formatInt(Number(p.value ?? 0))} casos · ${formatDecimal(Number(p.percent ?? 0), 1)}%</div>`;
      },
    },
    legend: {
      bottom: 0,
      left: "center",
      icon: "circle",
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { ...baseText, fontSize: 11 },
    },
    graphic: [
      {
        type: "text",
        left: "center",
        top: "38%",
        style: {
          text: formatCompact(total),
          fill: "#0f172a",
          fontSize: 24,
          fontWeight: 800,
          fontFamily: FONT,
        },
      },
      {
        type: "text",
        left: "center",
        top: "50%",
        style: {
          text: "casos",
          fill: "#64748b",
          fontSize: 11,
          fontFamily: FONT,
        },
      },
    ],
    series: [
      {
        type: "pie",
        radius: ["52%", "76%"],
        center: ["50%", "45%"],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: "#ffffff", borderWidth: 3 },
        label: { show: false },
        emphasis: { scale: true, scaleSize: 4 },
        data: rows,
      },
    ],
  };
}

export function buildYearlyOption(national: National): EChartsOption {
  const currentYear = latestYear(national.yearly.map((row) => row.year));
  return {
    textStyle: baseText,
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      ...tooltipStyle(),
    },
    legend: {
      top: 0,
      right: 0,
      icon: "roundRect",
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { ...baseText, fontSize: 11 },
    },
    grid: { left: 6, right: 6, top: 36, bottom: 8, containLabel: true },
    xAxis: {
      type: "category",
      data: national.yearly.map((row) => String(row.year)),
      axisLine: { lineStyle: { color: GRID_LINE } },
      axisTick: { show: false },
      axisLabel: { color: AXIS, fontSize: 11, fontWeight: 600 },
    },
    yAxis: [
      {
        type: "value",
        axisLabel: { color: AXIS, fontSize: 10, formatter: (value: number) => formatCompact(value) },
        splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
      },
      {
        type: "value",
        axisLabel: { color: AXIS, fontSize: 10 },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: "Casos",
        type: "bar",
        barWidth: 24,
        data: national.yearly.map((row) => ({
          value: row.cases,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: row.year === currentYear ? "#0f766e" : "#99f6e4",
          },
        })),
      },
      {
        name: "Defunciones",
        type: "line",
        yAxisIndex: 1,
        smooth: true,
        symbolSize: 7,
        data: national.yearly.map((row) => row.deaths),
        lineStyle: { width: 2, color: "#dc2626" },
        itemStyle: { color: "#dc2626" },
      },
    ],
  };
}

export function buildRegionYearOption(region: Region, week?: number): EChartsOption {
  const currentYear = latestYear(region.yearly.map((row) => row.year));
  return {
    textStyle: baseText,
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      ...tooltipStyle(),
    },
    legend: {
      top: 0,
      right: 0,
      icon: "roundRect",
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { ...baseText, fontSize: 11 },
    },
    grid: { left: 6, right: 6, top: 36, bottom: 8, containLabel: true },
    xAxis: {
      type: "category",
      data: region.yearly.map((row) => String(row.year)),
      axisLine: { lineStyle: { color: GRID_LINE } },
      axisTick: { show: false },
      axisLabel: { color: AXIS, fontSize: 11, fontWeight: 600 },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: AXIS, fontSize: 10, formatter: (value: number) => formatCompact(value) },
      splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
    },
    series: [
      {
        name: "Total del año",
        type: "bar",
        barWidth: 20,
        data: region.yearly.map((row) => ({
          value: row.cases,
          itemStyle: {
            borderRadius: [5, 5, 0, 0],
            color: row.year === currentYear ? "#0f766e" : "#cbd5e1",
          },
        })),
      },
      {
        name: week ? `Hasta la SE ${week}` : "Hasta la SE de corte",
        type: "bar",
        barWidth: 20,
        data: region.yearly.map((row) => ({
          value: row.casesToWeek,
          itemStyle: {
            borderRadius: [5, 5, 0, 0],
            color: row.year === currentYear ? "#f59e0b" : "#fcd34d",
          },
        })),
      },
    ],
  };
}

export function buildRegionWeeklyOption(region: Region): EChartsOption {
  const labels = region.weekly.map(([year, week]) => (week === 1 ? String(year) : ""));
  return {
    textStyle: baseText,
    tooltip: {
      trigger: "axis",
      ...tooltipStyle(),
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const p = list[0] as { dataIndex?: number; value?: number };
        const point = region.weekly[p.dataIndex ?? 0];
        if (!point) return "";
        return `<div><strong>${point[0]} · SE ${point[1]}</strong><br/>Casos: ${formatInt(point[2])}</div>`;
      },
    },
    grid: { left: 6, right: 12, top: 18, bottom: 8, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: GRID_LINE } },
      axisTick: { show: false },
      axisLabel: { color: AXIS, fontSize: 10, interval: 0 },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: AXIS, fontSize: 10, formatter: (value: number) => formatCompact(value) },
      splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
    },
    series: [
      {
        name: "Casos",
        type: "line",
        smooth: true,
        showSymbol: false,
        data: region.weekly.map(([, , cases]) => cases),
        lineStyle: { width: 2, color: "#0f766e" },
        itemStyle: { color: "#0f766e" },
        areaStyle: {
          color: {
            type: "linear" as const,
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(15,118,110,.24)" },
              { offset: 1, color: "rgba(15,118,110,.01)" },
            ],
          },
        },
      },
    ],
  };
}

export function buildNationalWeeklyVsYearOption(
  national: National,
  year: number,
): EChartsOption {
  const weeks = Array.from({ length: 53 }, (_, i) => i + 1);
  const map = new Map(
    national.weekly.filter((row) => row.year === year).map((row) => [row.week, row.cases]),
  );
  const previous = year - 1;
  const previousMap = new Map(
    national.weekly.filter((row) => row.year === previous).map((row) => [row.week, row.cases]),
  );
  return {
    textStyle: baseText,
    color: [YEAR_COLORS[year] ?? "#0f766e", "#94a3b8"],
    tooltip: { trigger: "axis", ...tooltipStyle() },
    legend: {
      top: 0,
      right: 0,
      icon: "roundRect",
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { ...baseText, fontSize: 11 },
    },
    grid: { left: 6, right: 16, top: 36, bottom: 8, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: weeks,
      axisLine: { lineStyle: { color: GRID_LINE } },
      axisTick: { show: false },
      axisLabel: { color: AXIS, fontSize: 10, interval: 4, formatter: (value: string) => `SE ${value}` },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: AXIS, fontSize: 10, formatter: (value: number) => formatCompact(value) },
      splitLine: { lineStyle: { color: GRID_LINE, type: "dashed" } },
    },
    series: [
      {
        name: String(year),
        type: "line",
        smooth: true,
        showSymbol: false,
        data: weeks.map((week) => map.get(week) ?? null),
        lineStyle: { width: 3 },
        areaStyle: {
          color: {
            type: "linear" as const,
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(15,118,110,.26)" },
              { offset: 1, color: "rgba(15,118,110,.02)" },
            ],
          },
        },
      },
      {
        name: String(previous),
        type: "line",
        smooth: true,
        showSymbol: false,
        data: weeks.map((week) => previousMap.get(week) ?? null),
        lineStyle: { width: 1.6, type: "dashed" },
      },
    ],
  };
}

import { describe, expect, it } from "vitest";
import {
  CHOROPLETH_COLORS,
  buildMapExpression,
  colorForValue,
  metricValue,
  quantileThresholds,
  rankRegions,
} from "@/lib/metrics";
import type { Region } from "@/lib/types";

function region(ubigeo: string, cases: number, incidence = 0, deaths = 0): Region {
  return {
    ubigeo,
    name: `Región ${ubigeo}`,
    population: 1_000_000,
    latest: { cases, incidence, deaths, fatality: 0 },
  } as unknown as Region;
}

const regions = [region("01", 10, 5, 1), region("02", 30, 15, 0), region("03", 20, 10, 2)];

describe("metricValue", () => {
  it("lee el indicador pedido", () => {
    expect(metricValue(regions[0], "cases")).toBe(10);
    expect(metricValue(regions[1], "incidence")).toBe(15);
    expect(metricValue(regions[2], "deaths")).toBe(2);
  });

  it("usa 0 cuando el valor falta", () => {
    const sinDatos = { latest: { cases: 5 } } as unknown as Region;
    expect(metricValue(sinDatos, "incidence")).toBe(0);
    expect(metricValue(sinDatos, "fatality")).toBe(0);
  });
});

describe("rankRegions", () => {
  it("ordena de mayor a menor y asigna ranking", () => {
    const ranked = rankRegions(regions, "cases");
    expect(ranked.map((item) => item.region.ubigeo)).toEqual(["02", "03", "01"]);
    expect(ranked.map((item) => item.rank)).toEqual([1, 2, 3]);
  });

  it("no muta el arreglo original", () => {
    const original = [...regions];
    rankRegions(regions, "cases");
    expect(regions).toEqual(original);
  });
});

describe("quantileThresholds", () => {
  it("devuelve umbrales crecientes", () => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const thresholds = quantileThresholds(values, 6);
    expect(thresholds.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < thresholds.length; i += 1) {
      expect(thresholds[i]).toBeGreaterThan(thresholds[i - 1]);
    }
  });

  it("devuelve [] si todos los valores son iguales o no hay datos", () => {
    expect(quantileThresholds([5, 5, 5])).toEqual([]);
    expect(quantileThresholds([])).toEqual([]);
    expect(quantileThresholds([Number.NaN])).toEqual([]);
  });

  it("usa escala lineal cuando hay muchos ceros", () => {
    const thresholds = quantileThresholds([0, 0, 0, 0, 0, 0, 0, 3], 6);
    expect(thresholds.length).toBe(6);
    expect(thresholds.every((value) => value > 0)).toBe(true);
  });
});

describe("colorForValue", () => {
  it("devuelve el primer color bajo el primer umbral y el último sobre el máximo", () => {
    const thresholds = [10, 20];
    expect(colorForValue(5, thresholds)).toBe(CHOROPLETH_COLORS[0]);
    expect(colorForValue(10, thresholds)).toBe(CHOROPLETH_COLORS[1]);
    expect(colorForValue(25, thresholds)).toBe(CHOROPLETH_COLORS[2]);
    expect(colorForValue(1_000_000, thresholds)).toBe(CHOROPLETH_COLORS[2]);
  });
});

describe("buildMapExpression", () => {
  it("arma una expresión step con los umbrales", () => {
    const expression = buildMapExpression({ "01": 5 }, [10, 20]) as unknown[];
    expect(expression[0]).toBe("step");
    expect(expression[1]).toEqual(["coalesce", ["feature-state", "value"], 0]);
    expect(expression.slice(3)).toEqual([10, CHOROPLETH_COLORS[1], 20, CHOROPLETH_COLORS[2]]);
  });
});

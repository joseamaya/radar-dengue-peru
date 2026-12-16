import { describe, expect, it } from "vitest";
import dashboardData from "@/public/data/dashboard.json";
import type { DashboardData, Region } from "@/lib/types";
import { historyCoverage, regionsWithoutHistory } from "@/lib/coverage";

const data = dashboardData as unknown as DashboardData;

function region(name: string, hasHistory: boolean): Region {
  return { name, hasHistory } as unknown as Region;
}

describe("regionsWithoutHistory / historyCoverage", () => {
  const regions = [region("LIMA", true), region("TACNA", false), region("HUANCAVELICA", false)];

  it("lista solo las regiones sin histórico", () => {
    expect(regionsWithoutHistory(regions).map((item) => item.name)).toEqual([
      "TACNA",
      "HUANCAVELICA",
    ]);
  });

  it("cuenta la cobertura", () => {
    expect(historyCoverage(regions)).toEqual({ withHistory: 1, total: 3 });
    expect(historyCoverage([])).toEqual({ withHistory: 0, total: 0 });
  });
});

describe("dataset publicado", () => {
  it("hasHistory coincide con tener semanas históricas", () => {
    for (const item of data.regions) {
      expect(item.hasHistory, item.name).toBe(item.weekly.length > 0);
    }
  });

  it("las regiones sin histórico tienen demografía en cero, no ausente", () => {
    for (const item of regionsWithoutHistory(data.regions)) {
      const total = item.demographics.ageGroups.reduce((sum, row) => sum + row.cases, 0);
      expect(total, item.name).toBe(0);
      expect(item.demographics.sex.every((row) => row.value === 0), item.name).toBe(true);
    }
  });
});

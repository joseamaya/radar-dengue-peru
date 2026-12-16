import { describe, expect, it } from "vitest";
import {
  formatCompact,
  formatDateEs,
  formatDateTimeEs,
  formatDecimal,
  formatDelta,
  formatInt,
  formatList,
  formatPct,
  formatRegionName,
  pctChange,
} from "@/lib/format";

describe("formatInt / formatDecimal / formatPct", () => {
  it("formatea números con separadores", () => {
    expect(formatInt(1234567)).toBe("1,234,567");
    expect(formatDecimal(3.14159, 1)).toBe("3.1");
    expect(formatPct(12.345, 2)).toBe("12.35%");
  });

  it("muestra raya para valores vacíos o inválidos", () => {
    expect(formatInt(null)).toBe("—");
    expect(formatInt(undefined)).toBe("—");
    expect(formatInt(Number.NaN)).toBe("—");
    expect(formatDecimal(null)).toBe("—");
    expect(formatPct(Number.NaN)).toBe("—");
  });
});

describe("formatCompact", () => {
  it("abrevia miles y millones", () => {
    expect(formatCompact(950)).toBe("950");
    expect(formatCompact(12_500)).toBe("12.5 k");
    expect(formatCompact(2_300_000)).toBe("2.3 M");
  });
});

describe("formatDateEs", () => {
  it("formatea fechas ISO en español", () => {
    expect(formatDateEs("2026-12-05")).toMatch(/5 de diciembre de 2026/);
  });

  it("devuelve el valor original si no es una fecha válida", () => {
    expect(formatDateEs("no-es-fecha")).toBe("no-es-fecha");
  });
});

describe("formatDateTimeEs", () => {
  it("devuelve el valor original si no es una fecha válida", () => {
    expect(formatDateTimeEs("no-es-fecha")).toBe("no-es-fecha");
  });
});

describe("pctChange / formatDelta", () => {  it("calcula la variación porcentual", () => {
    expect(pctChange(150, 100)).toBe(50);
    expect(pctChange(50, 100)).toBe(-50);
  });

  it("devuelve null si no hay base de comparación", () => {
    expect(pctChange(10, 0)).toBeNull();
  });

  it("formatea deltas con signo", () => {
    expect(formatDelta(12.3)).toBe("+12.3%");
    expect(formatDelta(-4.5)).toBe("-4.5%");
    expect(formatDelta(null)).toBe("—");
  });
});

describe("formatRegionName / formatList", () => {
  it("normaliza nombres de regiones", () => {
    expect(formatRegionName("MADRE DE DIOS")).toBe("Madre de Dios");
    expect(formatRegionName("LA LIBERTAD")).toBe("La Libertad");
    expect(formatRegionName("HUANCAVELICA")).toBe("Huancavelica");
  });

  it("une listas en español", () => {
    expect(formatList([])).toBe("");
    expect(formatList(["A"])).toBe("A");
    expect(formatList(["A", "B"])).toBe("A y B");
    expect(formatList(["A", "B", "C"])).toBe("A, B y C");
  });
});

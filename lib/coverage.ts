import type { Region } from "./types";

/** Regiones sin serie histórica en la fuente abierta. */
export function regionsWithoutHistory(regions: Region[]): Region[] {
  return regions.filter((region) => !region.hasHistory);
}

/** Cobertura del histórico abierto (regiones con al menos una semana de datos). */
export function historyCoverage(regions: Region[]): { withHistory: number; total: number } {
  return {
    withHistory: regions.filter((region) => region.hasHistory).length,
    total: regions.length,
  };
}

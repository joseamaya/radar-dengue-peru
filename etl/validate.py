#!/usr/bin/env python3
"""Validaciones mínimas del dataset publicado. Falla con código 1 si algo no cuadra."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data" / "dashboard.json"


def main() -> int:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    regions = data["regions"]
    national = data["national"]
    meta = data["meta"]

    errors: list[str] = []

    if len(regions) != 25:
        errors.append(f"Se esperaban 25 regiones y hay {len(regions)}")

    ubigeos = {region["ubigeo"] for region in regions}
    if len(ubigeos) != len(regions):
        errors.append("Hay ubigeos duplicados")

    cases_sum = sum(region["latest"]["cases"] for region in regions)
    deaths_sum = sum(region["latest"]["deaths"] for region in regions)

    if cases_sum != meta["totals"]["cases"]:
        errors.append(f"Casos: regiones={cases_sum} vs nacional={meta['totals']['cases']}")
    if deaths_sum != meta["totals"]["deaths"]:
        errors.append(f"Defunciones: regiones={deaths_sum} vs nacional={meta['totals']['deaths']}")
    if cases_sum != national["latest"]["cases"]:
        errors.append("El total de casos no coincide con el KPI nacional")
    if not national["weekly"]:
        errors.append("La serie semanal nacional está vacía")
    if not national["yearly"]:
        errors.append("La serie anual nacional está vacía")
    if not national["agePyramid"]:
        errors.append("La pirámide de edad está vacía")

    for region in regions:
        if region["latest"]["cases"] < 0:
            errors.append(f"{region['name']}: casos negativos")
        if region["latest"]["deaths"] < 0:
            errors.append(f"{region['name']}: defunciones negativas")
        if (region["latest"]["incidence"] or 0) < 0:
            errors.append(f"{region['name']}: incidencia negativa")
        for year, week, count in region["weekly"]:
            if not (2000 <= year <= 2030) or not (1 <= week <= 53) or count < 0:
                errors.append(f"{region['name']}: punto semanal inválido {year}-{week}={count}")
                break

    print(f"Regiones: {len(regions)}")
    print(f"Casos: {cases_sum:,} (nacional {national['latest']['cases']:,})")
    print(f"Defunciones: {deaths_sum:,} (nacional {national['latest']['deaths']:,})")
    print(f"Serie semanal nacional: {len(national['weekly'])} puntos")
    print(f"Corte: SE {meta['week']} · {meta['cutoffDate']}")

    if errors:
        print("\nERRORES:", file=sys.stderr)
        for error in errors:
            print(f"  - {error}", file=sys.stderr)
        return 1

    print("Validación OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

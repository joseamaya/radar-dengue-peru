#!/usr/bin/env python3
"""Validaciones mínimas del dataset publicado. Falla con código 1 si algo no cuadra."""

from __future__ import annotations

import csv
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data" / "dashboard.json"
CSV = ROOT / "public" / "data" / "casos-actual.csv"
SCHEMA = ROOT / "schema" / "dashboard.schema.json"


def main() -> int:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    regions = data["regions"]
    national = data["national"]
    meta = data["meta"]

    errors: list[str] = []

    # Esquema compartido con TypeScript (schema/dashboard.schema.json).
    try:
        import jsonschema
    except ImportError:
        print("AVISO: jsonschema no está instalado; se omite la validación de esquema.")
    else:
        schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
        validator = jsonschema.Draft202012Validator(schema)
        for error in sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path)):
            path = "/".join(str(part) for part in error.absolute_path) or "$"
            errors.append(f"schema: {path}: {error.message}")

    if len(regions) != 25:
        errors.append(f"Se esperaban 25 regiones y hay {len(regions)}")

    ubigeos = {region["ubigeo"] for region in regions}
    if len(ubigeos) != len(regions):
        errors.append("Hay ubigeos duplicados")
    for region in regions:
        if not re.fullmatch(r"\d{2}", region["ubigeo"]):
            errors.append(f"{region['name']}: ubigeo inválido ({region['ubigeo']!r})")

    # Consistencia del corte.
    if not 1 <= meta["week"] <= 53:
        errors.append(f"Semana epidemiológica fuera de rango: {meta['week']}")
    try:
        cutoff = date.fromisoformat(meta["cutoffDate"])
    except ValueError:
        cutoff = None
        errors.append(f"Fecha de corte inválida: {meta['cutoffDate']!r}")
    if cutoff:
        if cutoff > date.today():
            errors.append(f"La fecha de corte ({cutoff}) está en el futuro")
        if cutoff.year != meta["year"]:
            errors.append(f"El año del corte ({cutoff.year}) no coincide con meta.year ({meta['year']})")

    for point in national["weekly"]:
        if point["year"] == meta["year"] and point["week"] > meta["week"]:
            errors.append(f"La serie semanal tiene SE {point['week']}, posterior al corte SE {meta['week']}")
            break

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

    totals = meta["totals"]
    if totals["cases"]:
        expected_fatality = round(totals["deaths"] / totals["cases"] * 100, 2)
        if abs(expected_fatality - totals["fatality"]) > 0.01:
            errors.append(
                f"Letalidad nacional inconsistente: {totals['fatality']} vs {expected_fatality}"
            )

    # La exportación CSV debe reflejar las mismas regiones.
    if not CSV.exists():
        errors.append(f"Falta la exportación {CSV.relative_to(ROOT)}")
    else:
        with CSV.open(encoding="utf-8", newline="") as fh:
            csv_rows = list(csv.DictReader(fh))
        if len(csv_rows) != len(regions):
            errors.append(f"CSV: {len(csv_rows)} filas vs {len(regions)} regiones")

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

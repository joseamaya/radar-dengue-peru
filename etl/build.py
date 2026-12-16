#!/usr/bin/env python3
"""
Construye el dataset del dashboard a partir de:
  1. data/raw/sala_actual.json  (scrape de la Sala Situacional, 2026)
  2. data/raw/dengue_hist.csv (CSV histórico de Datos Abiertos, 2000-2025)
  3. data/reference/population.csv (INEI 2024)

Salida: public/data/dashboard.json + public/data/casos-actual.csv

El objetivo es que el frontend reciba un único JSON pequeño (~500 KB) con
todo lo necesario para el mapa, los KPIs y los gráficos.
"""

from __future__ import annotations

import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW_SALA = ROOT / "data" / "raw" / "sala_actual.json"
RAW_HIST = ROOT / "data" / "raw" / "dengue_hist.csv"
POP_CSV = ROOT / "data" / "reference" / "population.csv"
OUT_DIR = ROOT / "public" / "data"
OUT_JSON = OUT_DIR / "dashboard.json"
OUT_CSV = OUT_DIR / "casos-actual.csv"

# Últimos valores conocidos; solo se usan si el scrape y el dataset previo no
# tienen semana/fecha de corte.
DEFAULT_WEEK = 46
DEFAULT_CUTOFF = "2026-11-21"

AGE_GROUPS = [
    ("00 a 04 años", 0, 5),
    ("05 a 09 años", 5, 10),
    ("10 a 14 años", 10, 15),
    ("15 a 19 años", 15, 20),
    ("20 a 24 años", 20, 25),
    ("25 a 29 años", 25, 30),
    ("30 a 34 años", 30, 35),
    ("35 a 39 años", 35, 40),
    ("40 a 44 años", 40, 45),
    ("45 a 49 años", 45, 50),
    ("50 a 54 años", 50, 55),
    ("55 a 59 años", 55, 60),
    ("60 a 64 años", 60, 65),
    ("65 a 69 años", 65, 70),
    ("70 a más", 70, 200),
]

LIFE_GROUPS = [
    ("Niño (0 a 11 años)", 0, 12),
    ("Adolescente (12 a 17 años)", 12, 18),
    ("Joven (18 a 29 años)", 18, 30),
    ("Adulto (30 a 59 años)", 30, 60),
    ("Adulto mayor (60 años a más)", 60, 200),
]

CLINICAL_ORDER = [
    "DENGUE SIN SIGNOS DE ALARMA",
    "DENGUE CON SIGNOS DE ALARMA",
    "DENGUE GRAVE",
]


def clean_name(value: str) -> str:
    """Normaliza el nombre del departamento para casar CSV, app y GeoJSON."""
    value = unicodedata.normalize("NFKD", value or "")
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = value.upper().replace("\u200b", " ")
    value = re.sub(r"[¹²³*°º]", "", value)
    # La app agrega números como llamadas de nota al pie ("LA LIBERTAD12").
    value = re.sub(r"\d+$", "", value).strip()
    value = re.sub(r"\s+", " ", value).strip()
    return value


def num(value, default=0.0) -> float:
    if value is None:
        return default
    text = str(value).strip().replace("%", "").replace(" ", "")
    if not text:
        return default
    text = text.replace(",", ".")
    try:
        return float(text)
    except ValueError:
        return default


def integer(value, default=0) -> int:
    return int(round(num(value, default)))


def load_population() -> dict[str, dict]:
    out = {}
    with POP_CSV.open(encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            out[row["department"]] = {
                "ubigeo": row["ubigeo"].zfill(2),
                "name": row["department"],
                "population": int(row["population"]),
            }
    return out


def parse_sala(raw: dict) -> tuple[dict, dict]:
    """Devuelve (nacional, regiones) a partir de las tablas de la app."""
    tables = raw["tables"]

    # ---------- Nacional ----------
    t04_table = tables["ten-tbl04-tbl"]
    t04 = t04_table["rows"]
    # Los años son columnas de la tabla; se leen del encabezado para no quedar
    # desactualizados cuando la app agregue un año nuevo.
    years = [int(h.strip()) for h in t04_table.get("headers", [])[1:] if h.strip().isdigit()]
    if not years:
        years = [2021, 2022, 2023, 2024, 2025, 2026]

    def row_values(row):
        return [row[i] for i in range(1, 1 + len(years))]

    cases_total = row_values(t04[0])
    incidence_total = row_values(t04[1])
    deaths_total = row_values(t04[2])
    fatality_total = row_values(t04[3])
    cases_week = row_values(t04[4])
    incidence_week = row_values(t04[5])
    deaths_week = row_values(t04[6])
    fatality_week = row_values(t04[7])
    cases_current = row_values(t04[8])
    incidence_current = row_values(t04[9])
    deaths_current = row_values(t04[10])
    fatality_current = row_values(t04[11])

    yearly = []
    for i, year in enumerate(years):
        yearly.append(
            {
                "year": year,
                "cases": integer(cases_total[i]),
                "casesToWeek": integer(cases_week[i]),
                "incidence": num(incidence_total[i]),
                "incidenceToWeek": num(incidence_week[i]),
                "deaths": integer(deaths_total[i]),
                "deathsToWeek": integer(deaths_week[i]),
                "fatality": num(fatality_total[i]),
                "fatalityToWeek": num(fatality_week[i]),
                "currentWeekCases": integer(cases_current[i]),
                "currentWeekDeaths": integer(deaths_current[i]),
            }
        )

    t05a = tables["ten-tbl05a-tbl"]["rows"]
    # Columnas: diagnóstico | 2025 N | 2025 % | 2026 N | 2026 %
    diagnosis = {clean_name(r[0]): {"cases": integer(r[3]), "pct": num(r[4])} for r in t05a}

    t05b = tables["ten-tbl05b-tbl"]["rows"]
    age_groups = []
    sex = []
    for r in t05b:
        label = clean_name(r[0])
        item = {
            "label": r[0],
            "cases": integer(r[1]),
            "pct": num(r[2]),
            "incidence": num(r[3]),
            "deaths": integer(r[4]),
            "fatality": num(r[5]),
        }
        if label in ("MASCULINO", "FEMENINO"):
            sex.append({"name": label.title(), "value": item["cases"]})
        else:
            age_groups.append(item)

    # ---------- Series semanales (ECharts) ----------
    weekly_map: dict[tuple[int, int], dict] = {}
    fig02a = raw["charts"].get("ten-fig02a-echart") or {"series": []}
    for serie in fig02a["series"]:
        key = "confirmed" if serie["name"] == "CONFIRMADO" else "probable"
        for point in serie["data"] or []:
            value = point.get("value") if isinstance(point, dict) else point
            if not value or len(value) < 2:
                continue
            label, count = value[0], value[1]
            match = re.match(r"(\d{4})-(\d{2})", str(label))
            if not match:
                continue
            year, week = int(match.group(1)), int(match.group(2))
            weekly_map.setdefault((year, week), {"year": year, "week": week, "confirmed": 0, "probable": 0})
            weekly_map[(year, week)][key] = integer(count)
    weekly = []
    for key in sorted(weekly_map):
        item = weekly_map[key]
        item["cases"] = item["confirmed"] + item["probable"]
        weekly.append(item)

    cumulative = defaultdict(dict)
    fig02b = raw["charts"].get("ten-fig02b-echart") or {"series": []}
    for serie in fig02b["series"]:
        year = integer(serie["name"])
        for point in serie["data"] or []:
            value = point.get("value") if isinstance(point, dict) else point
            if not value or len(value) < 2 or value[1] is None:
                continue
            cumulative[year][int(value[0])] = integer(value[1])
    cumulative_weekly = []
    for year in sorted(cumulative):
        running = 0
        for week in sorted(cumulative[year]):
            running = max(running, cumulative[year][week])
            cumulative_weekly.append({"year": year, "week": week, "cases": running})

    pyramid = []
    fig03a = raw["charts"].get("ten-fig03a-echart") or {"series": []}
    if fig03a["series"]:
        female = fig03a["series"][0]["data"] or []
        male = fig03a["series"][1]["data"] or []
        for f, m in zip(female, male):
            fv, mv = f.get("value"), m.get("value")
            if not fv or not mv:
                continue
            pyramid.append(
                {
                    "label": str(fv[1]).strip(),
                    "female": abs(integer(fv[0])),
                    "male": abs(integer(mv[0])),
                }
            )

    national = {
        "latest": {
            "cases": yearly[-1]["cases"],
            "casesToWeek": yearly[-1]["casesToWeek"],
            "confirmed": diagnosis.get("CONFIRMADO", {}).get("cases", 0),
            "probable": diagnosis.get("PROBABLE", {}).get("cases", 0),
            "deaths": yearly[-1]["deaths"],
            "deathsToWeek": yearly[-1]["deathsToWeek"],
            "fatality": yearly[-1]["fatality"],
            "incidence": yearly[-1]["incidence"],
            "currentWeekCases": yearly[-1]["currentWeekCases"],
            "currentWeekDeaths": yearly[-1]["currentWeekDeaths"],
            "severe": diagnosis.get("DENGUE GRAVE", {}).get("cases", 0),
            "withWarning": diagnosis.get("DENGUE CON SIGNOS DE ALARMA", {}).get("cases", 0),
            "withoutWarning": diagnosis.get("DENGUE SIN SIGNOS DE ALARMA", {}).get("cases", 0),
        },
        "yearly": yearly,
        "weekly": weekly,
        "cumulativeWeekly": cumulative_weekly,
        "ageGroups": age_groups,
        "agePyramid": pyramid,
        "sex": sex,
    }

    # ---------- Regiones ----------
    t06a = tables["ten-tbl06a-tbl"]["rows"]
    t06b = {clean_name(r[0]): r for r in tables["ten-tbl06b-tbl"]["rows"]}
    t06c = {clean_name(r[0]): r for r in tables["ten-tbl06c-tbl"]["rows"]}

    regions: dict[str, dict] = {}
    for row in t06a:
        name = clean_name(row[0])
        if name in ("PERU", "TOTAL", "DEPARTAMENTOS"):
            continue
        yearly_region = []
        for i, year in enumerate(years):
            yearly_region.append(
                {
                    "year": year,
                    "cases": integer(row[1 + i]),
                    "casesToWeek": integer(row[1 + len(years) + i]),
                }
            )
        regions[name] = {
            "name": name,
            "yearly": yearly_region,
            "latest": {"cases": yearly_region[-1]["cases"], "casesToWeek": yearly_region[-1]["casesToWeek"]},
        }

    for name, row in t06b.items():
        if name not in regions:
            continue
        regions[name]["latest"].update(
            {
                "cases": integer(row[1]),
                "share": num(row[2]),
                "shareCumulative": num(row[3]),
                "incidence": num(row[4]),
                "deathsRelated": integer(row[5]),
                "deathsInvestigation": integer(row[6]),
                "deaths": integer(row[7]),
                "fatality": num(row[8]),
            }
        )

    for name, row in t06c.items():
        if name not in regions:
            continue
        regions[name]["clinical"] = {
            "confirmed": integer(row[2]),
            "confirmedPct": num(row[3]),
            "probable": integer(row[4]),
            "probablePct": num(row[5]),
            "severe": integer(row[6]),
            "severePct": num(row[7]),
            "withWarning": integer(row[8]),
            "withWarningPct": num(row[9]),
            "withoutWarning": integer(row[10]),
            "withoutWarningPct": num(row[11]),
        }

    return national, regions


def age_to_years(age: str, unit: str) -> float:
    value = num(age)
    unit = (unit or "").strip().upper()
    if unit == "M":
        return value / 12.0
    if unit == "D":
        return value / 365.25
    return value


def age_bucket(age: float) -> str:
    for label, low, high in AGE_GROUPS:
        if low <= age < high:
            return label
    return AGE_GROUPS[-1][0]


def life_bucket(age: float) -> str:
    for label, low, high in LIFE_GROUPS:
        if low <= age < high:
            return label
    return LIFE_GROUPS[-1][0]


def build_history(regions: dict) -> tuple[dict, dict]:
    """Agrega el CSV histórico: series semanales, demografía y clínica 2025."""
    if not RAW_HIST.exists():
        raise SystemExit(
            f"Falta {RAW_HIST}. Descargalo desde la Plataforma Nacional de Datos Abiertos "
            "o copiá /tmp/dengue_head.csv a data/raw/dengue_hist.csv"
        )

    dept_to_key = {name: name for name in regions}

    weekly = defaultdict(lambda: defaultdict(Counter))
    life = defaultdict(lambda: defaultdict(int))
    pyramid = defaultdict(lambda: defaultdict(int))
    sex = defaultdict(lambda: defaultdict(int))
    clinical = defaultdict(lambda: defaultdict(int))
    national_weekly = defaultdict(Counter)

    with RAW_HIST.open(encoding="utf-8", errors="replace", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            year = integer(row.get("ano"))
            if year < 2018 or year > 2025:
                continue
            week = integer(row.get("semana"))
            if not (1 <= week <= 53):
                continue
            raw_name = clean_name(row.get("departamento", ""))
            name = dept_to_key.get(raw_name)
            if not name:
                continue
            disease = clean_name(row.get("enfermedad", ""))
            age = age_to_years(row.get("edad", "0"), row.get("tipo_edad", "A"))
            sex_value = (row.get("sexo") or "").strip().upper()

            weekly[name][year][week] += 1
            national_weekly[year][week] += 1

            if year == 2025:
                life[name][life_bucket(age)] += 1
                pyramid[name][age_bucket(age)] += 1
                if sex_value in ("M", "F"):
                    sex[name][sex_value] += 1
                clinical[name][disease] += 1

    # Series semanales por región: sólo años con datos.
    for name in regions:
        series = []
        for year in sorted(weekly[name]):
            for week in sorted(weekly[name][year]):
                series.append([year, week, weekly[name][year][week]])
        regions[name]["weekly"] = series

        demo = {
            "ageGroups": [
                {"label": label, "cases": life[name].get(label, 0)}
                for label, _, _ in LIFE_GROUPS
            ],
            "pyramid": [
                {"label": label, "cases": pyramid[name].get(label, 0)}
                for label, _, _ in AGE_GROUPS
            ],
            "sex": [
                {"name": "Masculino", "value": sex[name].get("M", 0)},
                {"name": "Femenino", "value": sex[name].get("F", 0)},
            ],
        }
        regions[name]["demographics"] = demo
        regions[name]["clinicalHistory"] = [
            {"name": label.capitalize(), "value": clinical[name].get(label, 0)}
            for label in CLINICAL_ORDER
            if clinical[name].get(label, 0) > 0
        ]
        regions[name]["hasHistory"] = bool(series)

    national_series = []
    for year in sorted(national_weekly):
        for week in sorted(national_weekly[year]):
            national_series.append({"year": year, "week": week, "cases": national_weekly[year][week]})

    # Totales anuales nacionales desde el CSV (para validación).
    national_yearly_csv = defaultdict(int)
    for year, weeks in national_weekly.items():
        national_yearly_csv[year] = sum(weeks.values())

    return {"weekly": national_series, "yearlyCsv": {str(year): total for year, total in sorted(national_yearly_csv.items())}}, dict(regions)


def main() -> int:
    population = load_population()
    raw = json.loads(RAW_SALA.read_text(encoding="utf-8"))

    # Fallback: snapshot -> meta del dataset publicado -> último valor conocido.
    previous_meta: dict = {}
    if OUT_JSON.exists():
        try:
            previous_meta = json.loads(OUT_JSON.read_text(encoding="utf-8")).get("meta", {})
        except (OSError, ValueError):
            previous_meta = {}

    week = raw.get("epidemiologicalWeek") or previous_meta.get("week") or DEFAULT_WEEK
    cutoff = raw.get("cutoffDate") or previous_meta.get("cutoffDate") or DEFAULT_CUTOFF
    year = int(cutoff[:4]) if cutoff[:4].isdigit() else datetime.now(timezone.utc).year
    if not raw.get("epidemiologicalWeek") or not raw.get("cutoffDate"):
        print(f"   AVISO: la sala no informó semana/corte; se usa SE {week} · {cutoff}.")

    national, regions = parse_sala(raw)
    data_years = [item["year"] for item in national["yearly"]]

    # Completa las 25 regiones canónicas (la app puede omitir las que tienen 0).
    for name, info in population.items():
        if name not in regions:
            regions[name] = {
                "name": name,
                "yearly": [{"year": y, "cases": 0, "casesToWeek": 0} for y in data_years],
                "latest": {
                    "cases": 0,
                    "casesToWeek": 0,
                    "share": 0,
                    "shareCumulative": 0,
                    "incidence": 0,
                    "deathsRelated": 0,
                    "deathsInvestigation": 0,
                    "deaths": 0,
                    "fatality": 0,
                },
                "clinical": {
                    "confirmed": 0,
                    "confirmedPct": 0,
                    "probable": 0,
                    "probablePct": 0,
                    "severe": 0,
                    "severePct": 0,
                    "withWarning": 0,
                    "withWarningPct": 0,
                    "withoutWarning": 0,
                    "withoutWarningPct": 0,
                },
            }

    history, regions = build_history(regions)

    out_regions = []
    for name, info in population.items():
        region = regions[name]
        region["ubigeo"] = info["ubigeo"]
        region["name"] = name
        region["population"] = info["population"]
        latest = region["latest"]
        # Recalculamos la incidencia con una población consistente (INEI 2024).
        latest["incidence"] = round(latest["cases"] / info["population"] * 100_000, 2) if info["population"] else 0
        latest["fatality"] = round(latest["deaths"] / latest["cases"] * 100, 2) if latest["cases"] else 0
        out_regions.append(region)

    out_regions.sort(key=lambda r: r["latest"]["cases"], reverse=True)

    total_cases = sum(r["latest"]["cases"] for r in out_regions)
    total_deaths = sum(r["latest"]["deaths"] for r in out_regions)
    total_population = sum(r["population"] for r in out_regions)
    app_cases = national["latest"]["cases"]
    app_deaths = national["latest"]["deaths"]

    meta = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "week": week,
        "cutoffDate": cutoff,
        "year": year,
        "source": "CDC Perú / MINSA — Sala Situacional de Enfermedades Metaxénicas",
        "sourceUrl": raw.get("url"),
        "historySource": "Plataforma Nacional de Datos Abiertos — Vigilancia Epidemiológica de dengue (MINSA/CDC)",
        "historyUrl": "https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue",
        "populationSource": "INEI — Población por departamentos 2024",
        "license": "ODC-By",
        "disclaimer": (
            "Datos provisionales de vigilancia epidemiológica, sujetos a revisión por el MINSA. "
            "Los casos incluyen confirmados y probables. La incidencia se calcula con población INEI 2024 "
            "y puede diferir ligeramente de la publicada por el CDC."
        ),
        "totals": {
            "cases": app_cases,
            "deaths": app_deaths,
            "population": total_population,
            "incidence": national["latest"]["incidence"],
            "fatality": national["latest"]["fatality"],
        },
        "validation": {
            "nationalCasesApp": app_cases,
            "regionsSum": total_cases,
            "nationalDeathsApp": app_deaths,
            "regionsDeathsSum": total_deaths,
        },
    }

    payload = {"meta": meta, "national": national, "regions": out_regions, "history": history}

    # Evita PRs vacíos: comparamos todo salvo la fecha de generación.
    def comparable(data: dict) -> dict:
        copy = dict(data)
        copy["meta"] = {key: value for key, value in data["meta"].items() if key != "generatedAt"}
        return copy

    changed = True
    if OUT_JSON.exists():
        try:
            previous = json.loads(OUT_JSON.read_text(encoding="utf-8"))
            changed = comparable(previous) != comparable(payload)
        except (OSError, ValueError):
            changed = True

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if changed:
        tmp_json = OUT_JSON.with_suffix(".tmp")
        tmp_json.write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        tmp_json.replace(OUT_JSON)
    else:
        print("Sin cambios sustanciales; se conserva el dashboard y su fecha de generación.")

    with OUT_CSV.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            [
                "ubigeo",
                "departamento",
                "poblacion",
                f"casos_{year}",
                "confirmados",
                "probables",
                "incidencia_x100k",
                "defunciones",
                "letalidad_pct",
                "graves",
                "con_signos",
                "sin_signos",
            ]
        )
        for r in out_regions:
            c = r["clinical"]
            writer.writerow(
                [
                    r["ubigeo"],
                    r["name"],
                    r["population"],
                    r["latest"]["cases"],
                    c["confirmed"],
                    c["probable"],
                    r["latest"]["incidence"],
                    r["latest"]["deaths"],
                    r["latest"]["fatality"],
                    c["severe"],
                    c["withWarning"],
                    c["withoutWarning"],
                ]
            )

    print(f"OK -> {OUT_JSON.relative_to(ROOT)} ({OUT_JSON.stat().st_size / 1024:.1f} KB)")
    print(f"OK -> {OUT_CSV.relative_to(ROOT)}")
    print(f"   regiones={len(out_regions)} casos={total_cases:,} defunciones={total_deaths}")
    print(f"   validación: app={national['latest']['cases']:,} suma_regiones={total_cases:,}")
    if total_cases != national["latest"]["cases"]:
        print("   AVISO: la suma regional no coincide con el total nacional de la app (revisar).")

    # Validación básica de series.
    if not national["weekly"]:
        print("   AVISO: no se extrajo la serie semanal de la sala.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

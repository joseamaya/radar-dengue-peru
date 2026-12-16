#!/usr/bin/env python3
"""
Extrae la Sala Situacional de Enfermedades Metaxénicas del CDC Perú
(app Shiny) y guarda una copia cruda en data/raw/sala_actual.json.

La app no tiene API pública. Usamos un navegador headless para leer las
tablas reactable y las opciones de los gráficos ECharts que la propia app
ya renderizó. Si la app cambia o está caída, el build usa el último
snapshot versionado en data/raw/sala_actual.json.
"""

from __future__ import annotations

import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "sala_actual.json"
URL = "https://app7.dge.gob.pe/maps2/shiny_metaxenicas_web/"

TABLES = {
    "national_years": "ten-tbl04-tbl",
    "national_diagnosis": "ten-tbl05a-tbl",
    "national_age_sex": "ten-tbl05b-tbl",
    "regions_years": "ten-tbl06a-tbl",
    "regions_deaths": "ten-tbl06b-tbl",
    "regions_clinical": "ten-tbl06c-tbl",
}

CHARTS = [
    "ten-fig02a-echart",  # casos semanales por diagnóstico 2021-2026
    "ten-fig02b-echart",  # casos acumulados por año 2023-2026
    "ten-fig03a-echart",  # pirámide de edad 2026
    "ten-fig03b-echart",  # sexo 2026
]


def read_tables(page) -> dict:
    return page.evaluate(
        """() => {
          const out = {};
          document.querySelectorAll('.rt-table').forEach(t => {
            const host = t.closest('[data-reactable-output]');
            if (!host) return;
            const rows = Array.from(t.querySelectorAll('.rt-tr-group')).map(g =>
              Array.from(g.querySelectorAll('.rt-td')).map(c => c.innerText.trim())
            );
            // Las regiones con 0 casos pueden variar de orden entre renders.
            if (['ten-tbl06a-tbl', 'ten-tbl06b-tbl', 'ten-tbl06c-tbl'].includes(host.id)) {
              rows.sort((a, b) => (a[0] || '').localeCompare(b[0] || ''));
            }
            out[host.id] = {
              headers: Array.from(t.querySelectorAll('.rt-th')).map(h => h.innerText.trim()),
              rows
            };
          });
          return out;
        }"""
    )


def read_charts(page) -> dict:
    return page.evaluate(
        """(ids) => {
          const out = {};
          for (const id of ids) {
            const el = document.getElementById(id);
            if (!el || !window.echarts) { out[id] = null; continue; }
            const inst = echarts.getInstanceByDom(el);
            if (!inst) { out[id] = null; continue; }
            const o = inst.getOption() || {};
            out[id] = {
              series: (o.series || []).map(s => ({
                name: s.name,
                type: s.type,
                data: s.data
              }))
            };
          }
          return out;
        }""",
        CHARTS,
    )


def main() -> int:
    RAW.parent.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1600, "height": 1400})
        page.goto(URL, wait_until="networkidle", timeout=120_000)
        time.sleep(12)

        # La app carga los gráficos de la pestaña inicial de forma diferida.
        try:
            page.wait_for_function(
                """() => window.echarts && [
                  'ten-fig02a-echart',
                  'ten-fig02b-echart',
                  'ten-fig03a-echart',
                  'ten-fig03b-echart'
                ].every(id => echarts.getInstanceByDom(document.getElementById(id)))""",
                timeout=90_000,
            )
        except Exception:
            print("Aviso: los gráficos no terminaron de renderizar; se guarda lo disponible.", file=sys.stderr)
        time.sleep(8)

        page.click('a[data-value="Tablas"]:visible')
        time.sleep(10)

        tables: dict = {}
        # Cada pestaña materializa tablas distintas. La app renderiza de forma
        # diferida y lenta, así que esperamos por la tabla esperada.
        tabs = [
            ("Tabla: Casos según años", "ten-tbl06a-tbl"),
            ("Tabla: Casos y defunciones", "ten-tbl06b-tbl"),
            ("Tabla: Casos según diagnóstico", "ten-tbl06c-tbl"),
        ]
        for label, expected in tabs:
            try:
                loc = page.locator(f'a[data-value="{label}"]:visible').first
                loc.scroll_into_view_if_needed(timeout=15_000)
                loc.click(timeout=15_000)
            except Exception as exc:  # pragma: no cover - depende del sitio
                print(f"Aviso: no se pudo abrir '{label}': {exc}", file=sys.stderr)
            try:
                page.wait_for_function(
                    """(id) => {
                      const host = document.getElementById(id);
                      return host && host.querySelectorAll('.rt-tr-group').length > 0;
                    }""",
                    arg=expected,
                    timeout=45_000,
                )
            except Exception:
                print(f"Aviso: '{expected}' no apareció a tiempo.", file=sys.stderr)
            time.sleep(2)
            for key, value in read_tables(page).items():
                tables[key] = value

        charts = read_charts(page)
        body_text = page.inner_text("body")
        browser.close()

    # Snapshot previo: sirve para no perder datos si la app no respondió del todo.
    previous: dict = {}
    if RAW.exists():
        try:
            previous = json.loads(RAW.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            previous = {}

    # Fecha de corte y semana epidemiológica visibles en la app. Se buscan
    # junto a su etiqueta para no confundirlas con otras fechas del tablero.
    date_re = r"(\d{1,2})[-/](\d{1,2})[-/](\d{4})"
    week_match = re.search(
        r"(?:semana\s*epidemiol[oó]gica|SE)[^\d]{0,15}(\d{1,2})", body_text, re.I
    ) or re.search(r"SE\s*(\d{1,2})", body_text)
    date_match = re.search(
        r"(?:corte|fecha|actualizaci[oó]n|datos)[^\d]{0,60}" + date_re, body_text, re.I
    ) or re.search(date_re, body_text)

    cutoff = None
    if date_match:
        first, second, year = int(date_match.group(1)), int(date_match.group(2)), date_match.group(3)
        day, month = first, second
        # La app usa dd-mm-yyyy; si viene mm-dd-yyyy, se corrige solo.
        if month > 12 and day <= 12:
            day, month = month, day
        if 1 <= month <= 12 and 1 <= day <= 31:
            cutoff = f"{year}-{month:02d}-{day:02d}"

    week = int(week_match.group(1)) if week_match else None
    if week is not None and not (1 <= week <= 53):
        week = None

    if week is None and previous.get("epidemiologicalWeek"):
        week = previous["epidemiologicalWeek"]
        print("Aviso: no se leyó la semana; se conserva la del snapshot previo.", file=sys.stderr)
    if cutoff is None and previous.get("cutoffDate"):
        cutoff = previous["cutoffDate"]
        print("Aviso: no se leyó la fecha de corte; se conserva la del snapshot previo.", file=sys.stderr)

    # Completar tablas/gráficos faltantes con el snapshot previo.
    for key, prev_value in (previous.get("tables") or {}).items():
        if not (tables.get(key) or {}).get("rows") and prev_value:
            tables[key] = prev_value
            print(f"Aviso: se conserva la tabla previa '{key}'.", file=sys.stderr)
    charts_prev = previous.get("charts") or {}
    for key, prev_value in charts_prev.items():
        if charts.get(key) is None and prev_value is not None:
            charts[key] = prev_value
            print(f"Aviso: se conserva el gráfico previo '{key}'.", file=sys.stderr)

    payload = {
        "scrapedAt": datetime.now(timezone.utc).isoformat(),
        "url": URL,
        "epidemiologicalWeek": week,
        "cutoffDate": cutoff,
        "tables": tables,
        "charts": charts,
    }

    # Evita PRs vacíos: si la sala no cambió, conservamos el snapshot anterior.
    def comparable(data: dict) -> dict:
        return {key: value for key, value in data.items() if key != "scrapedAt"}

    if previous and comparable(previous) == comparable(payload):
        print("Sin cambios en la sala situacional; se conserva el snapshot.")
        print(f"   semana={payload['epidemiologicalWeek']} corte={payload['cutoffDate']}")
        return 0

    tmp = RAW.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(RAW)
    print(f"OK -> {RAW.relative_to(ROOT)} ({RAW.stat().st_size / 1024:.1f} KB)")
    print(f"   semana={payload['epidemiologicalWeek']} corte={payload['cutoffDate']} tablas={len(tables)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""
Descarga el CSV histórico de vigilancia de dengue desde la Plataforma
Nacional de Datos Abiertos (CKAN) y lo guarda en data/raw/dengue_hist.csv.

El portal bloquea clientes sin User-Agent de navegador, por eso enviamos
cabeceras equivalentes a un navegador real.
"""

from __future__ import annotations

import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "data" / "raw" / "dengue_hist.csv"
CKAN = (
    "https://www.datosabiertos.gob.pe/api/3/action/package_show"
    "?id=vigilancia-epidemiol%C3%B3gica-de-dengue"
)
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
    ),
    "Accept": "text/csv,application/json,text/html,*/*",
    "Accept-Language": "es-PE,es;q=0.9,en;q=0.8",
    "Referer": "https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue",
}


def get_json(url: str) -> dict:
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.loads(response.read().decode("utf-8"))


def download(url: str, dest: Path, attempts: int = 4) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".part")
    for attempt in range(1, attempts + 1):
        try:
            print(f"Descargando CSV (intento {attempt}/{attempts})…")
            request = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=300) as response:
                total = int(response.headers.get("Content-Length") or 0)
                written = 0
                with tmp.open("wb") as fh:
                    while True:
                        chunk = response.read(1024 * 1024)
                        if not chunk:
                            break
                        fh.write(chunk)
                        written += len(chunk)
                        if total:
                            print(f"\r  {written / 1024 / 1024:.1f} / {total / 1024 / 1024:.1f} MB", end="")
                print()
            with tmp.open("rb") as fh:
                header = fh.readline(300).decode("utf-8", errors="replace").lower()
            if "departamento" not in header or "distrito" not in header:
                raise ValueError("La descarga no parece un CSV de dengue (posible bloqueo WAF).")
            tmp.replace(dest)
            return
        except Exception as exc:  # pragma: no cover - depende de la red
            print(f"  Error: {exc}", file=sys.stderr)
            if tmp.exists():
                tmp.unlink()
            if attempt == attempts:
                raise SystemExit("No se pudo descargar el CSV histórico.") from exc
            time.sleep(3 * attempt)


def main(force: bool = False, meta_only: bool = False) -> int:
    if not meta_only and DEST.exists() and not force and DEST.stat().st_size > 10_000_000:
        print(f"Ya existe {DEST.relative_to(ROOT)} ({DEST.stat().st_size / 1024 / 1024:.1f} MB).")
        print("Usá --force para volver a descargarlo.")
        return 0

    print("Consultando metadatos CKAN…")
    package = get_json(CKAN)
    result = package.get("result")
    # La API de este portal devuelve el resultado como lista de datasets.
    if isinstance(result, list):
        result = result[0] if result else {}
    resources = (result or {}).get("resources", [])
    if not resources:
        raise SystemExit("El dataset no tiene recursos disponibles.")
    resource = resources[0]
    url = resource["url"]

    # Para usar la fecha del recurso como clave de cache del workflow.
    if meta_only:
        print(resource.get("last_modified") or "unknown")
        return 0

    print(f"Recurso: {resource.get('name')} ({resource.get('size')})")
    print(f"Última modificación: {resource.get('last_modified')}")

    download(url, DEST)
    # Guarda metadatos para trazabilidad.
    meta_path = DEST.with_suffix(".meta.json")
    meta_path.write_text(
        json.dumps(
            {
                "resource": resource.get("name"),
                "url": url,
                "lastModified": resource.get("last_modified"),
                "size": resource.get("size"),
                "downloadedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(f"OK -> {DEST.relative_to(ROOT)} ({DEST.stat().st_size / 1024 / 1024:.1f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main("--force" in sys.argv, "--meta-only" in sys.argv))

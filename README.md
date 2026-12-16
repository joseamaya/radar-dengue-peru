# Radar Dengue Perú

Tablero web interactivo para explorar el estado del dengue en el Perú, región por región. Incluye mapa coroplético, indicadores nacionales y regionales, tendencia semanal, perfil por edad y sexo, formas clínicas y descarga de datos.

**Demo en vivo:** https://radar-dengue-peru.vercel.app

**Fuentes:** Sala Situacional de Enfermedades Metaxénicas (CDC Perú / MINSA), microdatos abiertos de vigilancia de dengue y población INEI 2024.

> Los datos son provisionales y la fuente oficial publica **semanalmente**. El tablero muestra siempre la semana epidemiológica y la fecha de corte; no es un flujo en tiempo real.

## Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS 4
- **MapLibre GL JS** para el mapa coroplético (GeoJSON departamental)
- **ECharts** para las series y gráficos
- **Python** (solo stdlib + Playwright) para el ETL
- **Vercel** para el despliegue y **GitHub Actions** para la actualización semanal

## Inicio rápido

```bash
npm install
npm run dev
```

Abrí <http://localhost:3000>.

### Datos

El repositorio ya incluye el dataset procesado en `public/data/` y el snapshot de la sala situacional en `data/raw/sala_actual.json`. Para regenerarlos:

```bash
# Una sola vez: dependencias del ETL
pip install -r etl/requirements.txt
python -m playwright install chromium

# Descarga CSV histórico + scrape semanal + build
npm run data
```

El CSV histórico pesa ~117 MB y **no se versiona** (`data/raw/*.csv`). El script `etl/fetch_history.py` lo descarga desde CKAN con las cabeceras necesarias para evitar el bloqueo del portal.

## Estructura

```
app/
  page.tsx                     # tablero nacional
  region/[ubigeo]/page.tsx     # ficha por departamento (25 rutas estáticas)
  metodologia/page.tsx         # fuentes, definiciones y limitaciones
  api/health/route.ts          # estado y corte de datos
components/
  dashboard/                   # KPIs, mapa, ranking, tabla
  charts/                      # wrapper de ECharts
  map/                         # mapa MapLibre
  region/                      # ficha regional
data/
  geo/                         # GeoJSON departamental
  reference/population.csv     # población INEI 2024
  raw/                         # CSV histórico (ignorado) + snapshot 2026
etl/
  fetch_history.py             # descarga CKAN
  scrape_sala.py               # extrae tablas/gráficos de la app Shiny
  build.py                     # agrega, valida y genera JSON/CSV
  run.sh                       # pipeline completo
public/
  data/dashboard.json          # dataset del tablero
  data/casos-actual.csv       # exportación
  maplibre/                    # worker estático de MapLibre
```

## Cómo funciona el ETL

1. **Histórico:** consulta la API CKAN, descarga el CSV y agrega casos por departamento, semana, edad y sexo (2018–2025).
2. **Actualidad:** abre la app Shiny de la sala situacional con Playwright, lee las tablas reactable y las opciones de los gráficos ECharts, y guarda un snapshot en `data/raw/sala_actual.json`.
3. **Construcción:** normaliza ubigeos y nombres, calcula incidencia y letalidad, valida que la suma regional coincida con el total nacional y escribe `public/data/dashboard.json`.
4. **Publicación:** GitHub Actions ejecuta el pipeline cada lunes, abre un PR con los datos y lo mergea automáticamente; Vercel reconstruye el sitio. Si el corte tiene más de 21 días, el workflow emite un aviso.

Si la sala situacional no responde, el build usa el último snapshot versionado y el tablero sigue funcionando.

## API pública

- `GET /api/health` — estado, semana epidemiológica, fecha de corte y totales.
- `GET /api/regions` — todas las regiones con sus indicadores.
- `GET /api/regions?ubigeo=13` — una región (ej. La Libertad).
- `GET /data/dashboard.json` — dataset completo usado por el tablero.
- `GET /data/casos-actual.csv` — exportación del corte actual.

## Despliegue en Vercel

1. Subí el repositorio a GitHub.
2. Importalo en Vercel. Framework: **Next.js**. No requiere variables de entorno.
3. El workflow `.github/workflows/update-data.yml` actualiza los datos cada lunes. Verificá que Actions tenga permiso de escritura (`Settings → Actions → General → Workflow permissions`).

## Verificación

```bash
npm run lint
npm test            # unitarios (Vitest)
npm run build
npm run test:e2e    # E2E con Playwright (requiere build previo)
```

El build genera el tablero, la metodología, las APIs y las 25 fichas regionales como rutas estáticas (las fichas se prerenderizan). Los tests unitarios cubren las métricas, los formateadores y el esquema `schema/dashboard.schema.json`, que también valida el ETL en Python.

## Limitaciones

- Datos provisionales, sujetos a revisión por el MINSA.
- Los casos notificados no equivalen a personas únicas deduplicadas.
- La incidencia usa población INEI 2024 y puede diferir levemente de la publicada por el CDC.
- El histórico abierto no contiene registros de Huancavelica ni Tacna; se muestran como “sin histórico”, no como cero.
- La composición por edad y sexo de 2026 no está desagregada por departamento en la fuente semanal.
- El tablero no es una herramienta de diagnóstico ni de predicción.

## Licencia de los datos

Los microdatos históricos se distribuyen bajo **ODC-By**. Al reutilizarlos, atribuye al Ministerio de Salud del Perú / CDC Perú y a la Plataforma Nacional de Datos Abiertos. Este proyecto no representa un servicio oficial del Estado peruano.

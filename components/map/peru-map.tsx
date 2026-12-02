"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import peruGeo from "@/data/geo/peru_departamental_simple.json";
import type { DashboardData, Metric, Region } from "@/lib/types";
import { METRICS, metricValue, quantileThresholds, CHOROPLETH_COLORS } from "@/lib/metrics";
import { formatDecimal, formatInt } from "@/lib/format";

type Props = {
  data: DashboardData;
  metric: Metric;
  selectedUbigeo: string | null;
  onSelect: (ubigeo: string) => void;
  height?: number;
};

const SOURCE_ID = "departamentos";
const FILL_LAYER = "departamentos-fill";
const LINE_LAYER = "departamentos-line";
const SELECTED_LAYER = "departamentos-selected";

function buildData(
  geojson: typeof peruGeo,
  regions: Region[],
  metric: Metric,
) {
  const byUbigeo = new Map(regions.map((r) => [r.ubigeo, r]));
  return {
    type: "FeatureCollection" as const,
    features: geojson.features.map((feature) => {
      const ubigeo = String(feature.properties.FIRST_IDDP ?? "").padStart(2, "0");
      const region = byUbigeo.get(ubigeo);
      return {
        ...feature,
        properties: {
          ...feature.properties,
          ubigeo,
          name: region?.name ?? feature.properties.NOMBDEP,
          value: region ? metricValue(region, metric) : 0,
        },
      };
    }),
  };
}

export function PeruMap({ data, metric, selectedUbigeo, onSelect, height = 540 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const loadedRef = useRef(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const thresholds = useMemo(
    () => quantileThresholds(data.regions.map((r) => metricValue(r, metric)), 6),
    [data.regions, metric],
  );

  const geoData = useMemo(
    () => buildData(peruGeo, data.regions, metric),
    [data.regions, metric],
  );

  const latestRef = useRef({ geoData, thresholds });
  useEffect(() => {
    latestRef.current = { geoData, thresholds };
  }, [geoData, thresholds]);

  // Inicializa el mapa una sola vez.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Turbopack no resuelve el worker empaquetado de MapLibre; servimos una
    // copia estática desde /public.
    setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

    const map = new MapLibreMap({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#eef6f4" },
          },
        ],
      },
      bounds: [
        [-81.6, -18.6],
        [-68.2, 0.4],
      ],
      fitBoundsOptions: { padding: 24 },
      attributionControl: false,
      renderWorldCopies: false,
    });

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      const latest = latestRef.current;
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: latest.geoData as never,
        promoteId: "ubigeo",
      });

      const initialExpression: unknown[] = [
        "step",
        ["coalesce", ["get", "value"], 0],
        CHOROPLETH_COLORS[0],
      ];
      latest.thresholds.forEach((threshold, index) => {
        initialExpression.push(
          threshold,
          CHOROPLETH_COLORS[Math.min(index + 1, CHOROPLETH_COLORS.length - 1)],
        );
      });

      map.addLayer({
        id: FILL_LAYER,
        type: "fill",
        source: SOURCE_ID,
        paint: {
          "fill-color": initialExpression as never,
          "fill-opacity": 0.92,
        },
      });

      map.addLayer({
        id: LINE_LAYER,
        type: "line",
        source: SOURCE_ID,
        paint: {
          "line-color": "#ffffff",
          "line-width": 1.1,
        },
      });

      map.addLayer({
        id: SELECTED_LAYER,
        type: "line",
        source: SOURCE_ID,
        paint: {
          "line-color": "#0f172a",
          "line-width": 2.4,
        },
        filter: ["==", ["get", "ubigeo"], selectedUbigeo ?? "__none__"],
      });

      loadedRef.current = true;
      map.resize();
    });

    map.on("mousemove", FILL_LAYER, (event) => {
      const feature = event.features?.[0];
      if (!feature) return;
      map.getCanvas().style.cursor = "pointer";
      const props = feature.properties as {
        ubigeo: string;
        name: string;
        value: number;
      };
      const region = data.regions.find((r) => r.ubigeo === props.ubigeo);
      const tooltip = tooltipRef.current;
      if (!tooltip || !region) return;
      tooltip.innerHTML = `
        <div class="pointer-events-none rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xl backdrop-blur">
          <p class="text-[11px] font-semibold uppercase tracking-widest text-teal-700">${region.name}</p>
          <p class="mt-1 text-lg font-bold leading-none text-slate-900">${formatInt(region.latest.cases)} <span class="text-[10px] font-medium text-slate-500">casos</span></p>
          <div class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600">
            <span>Incidencia</span><span class="text-right font-semibold text-slate-900">${formatDecimal(region.latest.incidence ?? 0, 1)}</span>
            <span>Defunciones</span><span class="text-right font-semibold text-slate-900">${formatInt(region.latest.deaths ?? 0)}</span>
            <span>Letalidad</span><span class="text-right font-semibold text-slate-900">${formatDecimal(region.latest.fatality ?? 0, 2)}%</span>
          </div>
          <p class="mt-2 border-t border-slate-100 pt-1 text-[10px] text-slate-400">Clic para filtrar el tablero</p>
        </div>`;
      tooltip.style.opacity = "1";
      const point = event.point;
      tooltip.style.transform = `translate(${point.x + 14}px, ${point.y + 14}px)`;
    });

    map.on("mouseleave", FILL_LAYER, () => {
      map.getCanvas().style.cursor = "";
      if (tooltipRef.current) tooltipRef.current.style.opacity = "0";
    });

    map.on("click", FILL_LAYER, (event) => {
      const feature = event.features?.[0];
      const ubigeo = feature?.properties?.ubigeo;
      if (ubigeo) onSelectRef.current(String(ubigeo));
    });

    mapRef.current = map;
    return () => {
      loadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualiza valores y escala cuando cambia la métrica o los datos.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    source?.setData(geoData as never);
    const expression: unknown[] = [
      "step",
      ["coalesce", ["get", "value"], 0],
      CHOROPLETH_COLORS[0],
    ];
    thresholds.forEach((threshold, index) => {
      expression.push(threshold, CHOROPLETH_COLORS[Math.min(index + 1, CHOROPLETH_COLORS.length - 1)]);
    });
    map.setPaintProperty(FILL_LAYER, "fill-color", expression as never);
  }, [geoData, thresholds]);

  // Actualiza la selección.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    map.setFilter(SELECTED_LAYER, ["==", ["get", "ubigeo"], selectedUbigeo ?? "__none__"]);
  }, [selectedUbigeo]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full overflow-hidden rounded-2xl bg-[#eef6f4]"
        role="application"
        aria-label="Mapa interactivo del dengue por departamento en el Perú"
      />
      <div
        ref={tooltipRef}
        className="pointer-events-none absolute left-0 top-0 z-20 opacity-0 transition-opacity duration-150"
      />
      <div className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 shadow-sm backdrop-blur">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          {METRICS[metric].short}
        </p>
        <div className="flex items-center gap-1">
          {CHOROPLETH_COLORS.slice(0, thresholds.length + 1).map((color, index) => (
            <span
              key={`${color}-${index}`}
              className="h-2.5 w-7 rounded-sm"
              style={{ backgroundColor: color }}
              title={`${index === 0 ? "0" : formatDecimal(thresholds[index - 1] ?? 0, 1)}+`}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[9px] text-slate-400">
          <span>menor</span>
          <span>mayor</span>
        </div>
      </div>
    </div>
  );
}

import type { NextRequest } from "next/server";
import data from "@/public/data/dashboard.json";

const CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";

export function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("ubigeo");
  if (raw !== null && !/^\d{1,2}$/.test(raw)) {
    return Response.json(
      { error: "ubigeo inválido: se esperan 1 o 2 dígitos (ej. 13)" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ubigeo = raw?.padStart(2, "0") ?? null;
  const regions = ubigeo
    ? data.regions.filter((region) => region.ubigeo === ubigeo)
    : data.regions;

  if (ubigeo && regions.length === 0) {
    return Response.json(
      { error: `No existe la región con ubigeo ${ubigeo}` },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(
    {
      meta: {
        week: data.meta.week,
        cutoffDate: data.meta.cutoffDate,
        generatedAt: data.meta.generatedAt,
        source: data.meta.sourceUrl,
        license: data.meta.license,
      },
      count: regions.length,
      regions,
    },
    { headers: { "Cache-Control": CACHE } },
  );
}

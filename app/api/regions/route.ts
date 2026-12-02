import type { NextRequest } from "next/server";
import data from "@/public/data/dashboard.json";

export function GET(request: NextRequest) {
  const ubigeo = request.nextUrl.searchParams.get("ubigeo");
  const regions = ubigeo
    ? data.regions.filter((region) => region.ubigeo === ubigeo)
    : data.regions;

  return Response.json({
    meta: {
      week: data.meta.week,
      cutoffDate: data.meta.cutoffDate,
      generatedAt: data.meta.generatedAt,
      source: data.meta.sourceUrl,
      license: data.meta.license,
    },
    count: regions.length,
    regions,
  });
}

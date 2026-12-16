import data from "@/public/data/dashboard.json";

export function GET() {
  return Response.json(
    {
      status: "ok",
      week: data.meta.week,
      cutoffDate: data.meta.cutoffDate,
      generatedAt: data.meta.generatedAt,
      source: data.meta.sourceUrl,
      regions: data.regions.length,
      cases: data.meta.totals.cases,
      deaths: data.meta.totals.deaths,
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } },
  );
}

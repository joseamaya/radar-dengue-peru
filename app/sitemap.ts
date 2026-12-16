import type { MetadataRoute } from "next";
import dashboardData from "@/public/data/dashboard.json";
import type { DashboardData } from "@/lib/types";
import { SITE_URL } from "@/lib/site";

const data = dashboardData as unknown as DashboardData;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(data.meta.generatedAt);
  return [
    { url: SITE_URL, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/metodologia`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    ...data.regions.map((region) => ({
      url: `${SITE_URL}/region/${region.ubigeo}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}

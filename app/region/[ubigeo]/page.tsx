import type { Metadata } from "next";
import { notFound } from "next/navigation";
import dashboardData from "@/public/data/dashboard.json";
import type { DashboardData } from "@/lib/types";
import { rankRegions } from "@/lib/metrics";
import { RegionDetail } from "@/components/region/region-detail";

const data = dashboardData as unknown as DashboardData;

type Props = {
  params: Promise<{ ubigeo: string }>;
};

export function generateStaticParams() {
  return data.regions.map((region) => ({ ubigeo: region.ubigeo }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ubigeo } = await params;
  const region = data.regions.find((item) => item.ubigeo === ubigeo);
  if (!region) return { title: "Región no encontrada | Radar Dengue Perú" };
  return {
    title: `${region.name} — Dengue ${data.meta.year} | Radar Dengue Perú`,
    description: `Casos, incidencia, defunciones y tendencia del dengue en ${region.name}. Corte SE ${data.meta.week} de ${data.meta.year}.`,
    alternates: { canonical: `/region/${ubigeo}` },
  };
}

export default async function RegionPage({ params }: Props) {
  const { ubigeo } = await params;
  const region = data.regions.find((item) => item.ubigeo === ubigeo);
  if (!region) notFound();

  const rank = rankRegions(data.regions, "cases").find((item) => item.region.ubigeo === ubigeo)?.rank ?? 0;

  return <RegionDetail data={data} region={region} rank={rank} />;
}

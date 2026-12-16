import dashboardData from "@/public/data/dashboard.json";
import type { DashboardData } from "@/lib/types";
import { Dashboard } from "@/components/dashboard/dashboard";

const data = dashboardData as unknown as DashboardData;

export const metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return <Dashboard initialData={data} />;
}

import DashboardPage from "@/modules/dashboard/pages/dashboard-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <DashboardPage constellationId={(await params).constellationId} />;
}

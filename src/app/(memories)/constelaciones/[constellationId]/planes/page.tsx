import { PlansPage } from "@/modules/plans/pages/plans-page";

export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <PlansPage id={(await params).constellationId} />;
}

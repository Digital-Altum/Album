import { TimeCapsulesPage } from "@/modules/time-capsules/pages/time-capsules-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <TimeCapsulesPage id={(await params).constellationId} />;
}

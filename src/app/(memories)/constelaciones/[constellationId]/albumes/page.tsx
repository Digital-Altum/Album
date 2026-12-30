import { GroupsPage } from "@/modules/groups/pages/groups-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <GroupsPage constellationId={(await params).constellationId} />;
}

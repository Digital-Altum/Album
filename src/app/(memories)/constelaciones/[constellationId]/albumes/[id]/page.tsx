import { GroupDetailPage } from "@/modules/groups/pages/group-detail-page";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string; constellationId: string }>;
}) {
  const { id, constellationId } = await params;
  return <GroupDetailPage constellationId={constellationId} id={id} />;
}

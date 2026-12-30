import { WhiteboardPage } from "@/modules/whiteboards/pages/whiteboards-page";
export default async function Page({
  params,
}: {
  params: Promise<{ constellationId: string; boardId: string }>;
}) {
  const { constellationId, boardId } = await params;
  return <WhiteboardPage space={constellationId} id={boardId} />;
}

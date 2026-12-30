import { WhiteboardsPage } from "@/modules/whiteboards/pages/whiteboards-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <WhiteboardsPage id={(await params).constellationId} />;
}

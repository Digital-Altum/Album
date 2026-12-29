import AlbumDetailPage from "@/modules/albums/pages/album-detail-page";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AlbumDetailPage id={(await params).id} />;
}

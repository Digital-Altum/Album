import FavoritesPage from "@/modules/favorites/pages/favorites-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <FavoritesPage constellationId={(await params).constellationId} />;
}

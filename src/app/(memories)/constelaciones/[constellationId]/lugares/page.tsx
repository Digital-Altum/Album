import PlacesPage from "@/modules/places/pages/places-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <PlacesPage constellationId={(await params).constellationId} />;
}

import { ConstellationSettingsPage } from "@/modules/constellations/pages/constellation-settings-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <ConstellationSettingsPage id={(await params).constellationId} />;
}

import { JournalPage } from "@/modules/journal/pages/journal-page";
export default async function Page({ params }: { params: Promise<{ constellationId: string }> }) {
  return <JournalPage id={(await params).constellationId} />;
}

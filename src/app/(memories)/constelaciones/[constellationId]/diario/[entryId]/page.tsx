import { JournalEntryPage } from "@/modules/journal/pages/journal-page";
export default async function Page({
  params,
}: {
  params: Promise<{ constellationId: string; entryId: string }>;
}) {
  const { constellationId, entryId } = await params;
  return <JournalEntryPage space={constellationId} id={entryId} />;
}

import { getLibrary } from "@/modules/memories/api/library";
import { PageHeading } from "@/shared/components/page-heading";
import { UploadDialog } from "@/modules/memories/components/upload-dialog";
import { TimelineGallery } from "../components/timeline-gallery";
export default async function TimelinePage({ query = "" }: { query?: string }) {
  const { memories, groups, demo } = await getLibrary();
  return (
    <div className="grid gap-8">
      <PageHeading
        title="Mi línea del tiempo"
        description={`${memories.length} recuerdos · Tu historia, día a día.`}
        action={<UploadDialog demo={demo} groups={groups} />}
      />
      <TimelineGallery
        key={query}
        memories={memories}
        groups={groups}
        demo={demo}
        initialQuery={query}
      />
    </div>
  );
}

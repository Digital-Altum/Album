import { getLibrary } from "@/modules/memories/api/library";
import { PageHeading } from "@/shared/components/page-heading";
import { UploadDialog } from "@/modules/memories/components/upload-dialog";
import { TimelineGallery } from "../components/timeline-gallery";
export default async function TimelinePage({
  constellationId,
  query = "",
}: {
  constellationId: string;
  query?: string;
}) {
  const { memories, groups, demo } = await getLibrary(constellationId);
  return (
    <div className="grid gap-8">
      <PageHeading
        title="Línea del tiempo"
        description={`${memories.length} ${memories.length === 1 ? "recuerdo" : "recuerdos"}`}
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

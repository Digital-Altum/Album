import Link from "next/link";
import { notFound } from "next/navigation";
import { FavoriteButton } from "@/modules/favorites/components/favorite-button";
import { AddExisting } from "@/modules/groups/components/add-existing";
import { GroupForm } from "@/modules/groups/components/group-form";
import { GroupViews } from "@/modules/groups/components/group-views";
import { getLibrary } from "@/modules/memories/api/library";
import { UploadDialog } from "@/modules/memories/components/upload-dialog";
import { Media } from "@/shared/components/media";
import { constellationPath } from "@/modules/constellations/lib/context";

export async function GroupDetailPage({
  constellationId,
  id,
}: {
  constellationId: string;
  id: string;
}) {
  const { groups, memories, demo } = await getLibrary(constellationId);
  const album = groups.find((group) => group.id === id);
  if (!album) notFound();

  return (
    <div className="grid gap-8">
      <Link className="text-link" href={`${constellationPath(constellationId)}/albumes`}>
        ← Volver a álbumes
      </Link>
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <p className="text-sm text-primary">
            {album.memories.length} {album.memories.length === 1 ? "recuerdo" : "recuerdos"}
          </p>
          <h1 className="page-title my-4">{album.title}</h1>
          <p className="muted whitespace-pre-wrap leading-7">{album.description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <UploadDialog
              demo={demo}
              groups={groups.map(({ id, title }) => ({ id, title }))}
              groupId={album.id}
            />
            <AddExisting group={album} memories={memories} demo={demo} />
            <GroupForm demo={demo} existing={album} />
            <FavoriteButton
              kind="album"
              id={album.id}
              title={album.title}
              favorite={album.is_favorite ?? false}
              demo={demo}
              showLabel
            />
          </div>
        </div>
        {album.memories[0] && (
          <div className="photo-frame aspect-[16/10]">
            <Media memory={album.memories[0]} />
          </div>
        )}
      </div>
      <GroupViews group={album} groups={groups} demo={demo} />
    </div>
  );
}

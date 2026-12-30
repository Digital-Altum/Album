import Link from "next/link";
import { Images } from "lucide-react";
import type { Group } from "@/modules/memories/lib/types";
import { Media } from "@/shared/components/media";
import { FavoriteButton } from "@/modules/favorites/components/favorite-button";
import { constellationPath } from "@/modules/constellations/lib/context";
export function GroupCard({
  group,
  demo,
  portrait = false,
}: {
  group: Group;
  demo: boolean;
  portrait?: boolean;
}) {
  const count = group.memoryCount ?? group.memories.length;
  return (
    <article className="relative min-w-0">
      <Link
        href={`${constellationPath(group.space_id)}/albumes/${group.id}`}
        className="group block"
      >
        <div className={`photo-frame ${portrait ? "aspect-[4/5]" : "aspect-[4/3]"}`}>
          {group.memories[0] ? (
            <Media memory={group.memories[0]} />
          ) : (
            <div className="grid h-full place-content-center">
              <Images className="size-10 text-muted-foreground/60" />
            </div>
          )}
        </div>
        <h3 className="mt-3 font-display text-3xl group-hover:text-primary">{group.title}</h3>
        <p className="mt-1 text-xs muted">
          {count} {count === 1 ? "recuerdo" : "recuerdos"}
          {group.description && " · " + group.description}
        </p>
      </Link>
      <FavoriteButton
        kind="album"
        id={group.id}
        title={group.title}
        favorite={group.is_favorite ?? false}
        demo={demo}
        className="absolute top-2 left-2"
      />
    </article>
  );
}

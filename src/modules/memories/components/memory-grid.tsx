import type { Memory, Group } from "../lib/types";
import { formatDate } from "../lib/dates";
import { MemoryViewer } from "./memory-viewer";
import { Media } from "@/shared/components/media";
import { EmptyState } from "@/shared/components/empty-state";
import { FavoriteButton } from "@/modules/favorites/components/favorite-button";
import { cn } from "@/shared/lib/utils";
export function MemoryGrid({
  memories,
  groups = [],
  demo,
  layout = "grid",
  columns = 4,
}: {
  memories: Memory[];
  groups?: Group[];
  demo: boolean;
  layout?: "grid" | "masonry";
  columns?: 2 | 3 | 4;
}) {
  if (!memories.length)
    return (
      <EmptyState
        title="Aún no hay recuerdos"
        description="Los momentos que guardes aparecerán aquí."
      />
    );
  return (
    <div
      className={
        layout === "masonry"
          ? "columns-2 gap-4 lg:columns-3"
          : cn(
              "grid grid-cols-2 gap-4",
              columns === 3 && "lg:grid-cols-3",
              columns === 4 && "md:grid-cols-3 lg:grid-cols-4",
            )
      }
    >
      {memories.map((memory, index) => (
        <div
          key={memory.id}
          className={cn("relative min-w-0 break-inside-avoid", layout === "masonry" && "mb-5")}
        >
          <MemoryViewer memories={memories} index={index} groups={groups} demo={demo}>
            <button type="button" className="group block w-full text-left">
              <div
                className={`photo-frame ${layout === "masonry" && index % 3 === 1 ? "aspect-[4/5]" : "aspect-[4/3]"}`}
              >
                <Media memory={memory} />
              </div>
              <p className="mt-2 text-sm font-medium group-hover:text-primary">{memory.title}</p>
              <p className="text-xs muted">
                {formatDate(memory.captured_on)}
                {memory.location && " · " + memory.location}
              </p>
            </button>
          </MemoryViewer>
          <FavoriteButton
            kind="memory"
            id={memory.id}
            title={memory.title}
            favorite={memory.is_favorite}
            demo={demo}
            className="absolute top-2 left-2"
          />
        </div>
      ))}
    </div>
  );
}

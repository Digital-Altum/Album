import { GroupCard } from "@/modules/groups/components/group-card";
import { getMemoryGallery } from "@/modules/memories/api/gallery";
import { getAlbumCards } from "@/modules/groups/api/cards";
import { constellationPath } from "@/modules/constellations/lib/context";
import Link from "next/link";
import { PageHeading } from "@/shared/components/page-heading";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { EmptyState } from "@/shared/components/empty-state";

export default async function FavoritesPage({
  constellationId,
  page,
}: {
  constellationId: string;
  page: number;
}) {
  const [{ memories: favoriteMemories, groups, demo, hasNext }, { groups: favoriteAlbums }] =
    await Promise.all([
      getMemoryGallery(constellationId, { favoritesOnly: true, page }),
      getAlbumCards(constellationId, { favoritesOnly: true }),
    ]);
  const empty = !favoriteMemories.length && !favoriteAlbums.length;

  return (
    <div className="grid gap-8">
      <PageHeading
        title="Mis favoritos"
        description="Los recuerdos y álbumes que has marcado en esta constelación."
      />
      {empty && (
        <EmptyState
          title="Aún no hay favoritos"
          description="Toca el corazón de una foto, un video o un álbum para guardarlo aquí."
        />
      )}
      {favoriteMemories.length > 0 && (
        <section className="grid gap-5">
          <h2 className="section-title">Fotos y videos</h2>
          <MemoryGrid memories={favoriteMemories} groups={groups} demo={demo} layout="masonry" />
        </section>
      )}
      {(page > 1 || hasNext) && (
        <nav className="flex flex-wrap gap-4 text-sm" aria-label="Páginas de recuerdos favoritos">
          {page > 1 && (
            <Link
              className="text-link"
              href={`${constellationPath(constellationId)}/favoritos?pagina=${page - 1}`}
            >
              Anterior
            </Link>
          )}
          {hasNext && (
            <Link
              className="text-link"
              href={`${constellationPath(constellationId)}/favoritos?pagina=${page + 1}`}
            >
              Siguiente
            </Link>
          )}
        </nav>
      )}
      {favoriteAlbums.length > 0 && (
        <section className="section-rule grid gap-5">
          <h2 className="section-title">Álbumes</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {favoriteAlbums.map((album) => (
              <GroupCard key={album.id} group={album} demo={demo} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

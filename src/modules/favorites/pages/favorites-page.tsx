import Link from "next/link";
import { MapPin } from "lucide-react";
import { GroupCard } from "@/modules/groups/components/group-card";
import { getLibrary } from "@/modules/memories/api/library";
import { PageHeading } from "@/shared/components/page-heading";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { getPlaces } from "@/modules/places/api/queries";
import { EmptyState } from "@/shared/components/empty-state";
import { FavoriteButton } from "../components/favorite-button";
import { constellationPath } from "@/modules/constellations/lib/context";

export default async function FavoritesPage({ constellationId }: { constellationId: string }) {
  const [{ memories, groups, demo }, places] = await Promise.all([
    getLibrary(constellationId),
    getPlaces(constellationId),
  ]);
  const favoriteMemories = memories.filter((memory) => memory.is_favorite);
  const favoriteAlbums = groups.filter((album) => album.is_favorite);
  const favoritePlaces = places.filter((place) => place.is_favorite);
  const empty = !favoriteMemories.length && !favoriteAlbums.length && !favoritePlaces.length;

  return (
    <div className="grid gap-8">
      <PageHeading
        title="Mis favoritos"
        description="Los recuerdos, álbumes y lugares que has guardado en esta constelación."
      />
      {empty && (
        <EmptyState
          title="Aún no hay favoritos"
          description="Toca el corazón de una foto, un video, un álbum o un lugar para guardarlo aquí."
        />
      )}
      {favoriteMemories.length > 0 && (
        <section className="grid gap-5">
          <h2 className="section-title">Fotos y videos</h2>
          <MemoryGrid memories={favoriteMemories} groups={groups} demo={demo} layout="masonry" />
        </section>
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
      {favoritePlaces.length > 0 && (
        <section className="section-rule grid gap-5">
          <h2 className="section-title">Lugares</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {favoritePlaces.map((place) => (
              <li
                key={place.id}
                className="flex min-w-0 items-center justify-between gap-3 rounded-lg border p-3"
              >
                <Link
                  className="flex items-center gap-2 text-link"
                  href={`${constellationPath(constellationId)}/lugares#lugar-${place.id}`}
                >
                  <MapPin className="size-4 shrink-0" aria-hidden />
                  {place.name}
                </Link>
                <FavoriteButton
                  kind="place"
                  id={place.id}
                  title={place.name}
                  favorite={place.is_favorite}
                  demo={demo}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

import { getLibrary } from "@/modules/memories/api/library";
import { PageHeading } from "@/shared/components/page-heading";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { EmptyState } from "@/shared/components/empty-state";
import { FavoriteButton } from "@/modules/favorites/components/favorite-button";
import type { Memory } from "@/modules/memories/lib/types";
import { getPlaces } from "../api/queries";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { constellationPath } from "@/modules/constellations/lib/context";
import { formatDate } from "@/modules/memories/lib/dates";
import { getPlaceMap } from "../api/map-queries";
import { PlacesAtlas } from "../components/places-atlas";
import { placeStates } from "../lib/map";
export default async function PlacesPage({ constellationId }: { constellationId: string }) {
  const [{ memories, groups, demo }, places, { active }, atlas] = await Promise.all([
    getLibrary(constellationId),
    getPlaces(constellationId),
    getSpaceContext(constellationId),
    getPlaceMap(constellationId),
  ]);
  const canContribute = active.role !== "viewer";
  const base = constellationPath(constellationId);
  const byPlace = new Map<string, Memory[]>();
  for (const memory of memories) {
    if (!memory.place_id) continue;
    const items = byPlace.get(memory.place_id) ?? [];
    items.push(memory);
    byPlace.set(memory.place_id, items);
  }
  return (
    <div className="grid gap-8">
      <PageHeading
        title="Lugares"
        description="Visita de nuevo los lugares donde quedaron tus recuerdos."
      />
      <PlacesAtlas
        places={places}
        territories={atlas.territories}
        favorites={atlas.favorites}
        tileKey={atlas.tileKey}
        search={atlas.search}
      />
      {places.length === 0 && (
        <EmptyState
          title="Lugares por recordar"
          description={
            canContribute
              ? "Crea un lugar o escribe su nombre al añadir un recuerdo."
              : "Aquí aparecerán los lugares guardados en esta constelación."
          }
        />
      )}
      {places.map((place) => {
        const items = byPlace.get(place.id);
        const visits = atlas.visits.filter(
          (visit) => visit.place_id === place.id && visit.visited_on,
        );
        return (
          <section
            key={place.id}
            id={`lugar-${place.id}`}
            className="section-rule grid scroll-mt-36 gap-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="section-title">{place.name}</h2>
                <p className="muted text-sm">
                  {placeStates[place.status]}
                  {place.visited_on ? ` · ${formatDate(place.visited_on)}` : ""}
                </p>
              </div>
              <FavoriteButton
                kind="place"
                id={place.id}
                title={place.name}
                favorite={place.is_favorite}
                demo={demo}
              />
            </div>
            {place.address && <p className="muted text-sm">{place.address}</p>}
            {place.description && (
              <p className="whitespace-pre-wrap text-sm">{place.description}</p>
            )}
            {visits.length > 0 && (
              <ul className="flex flex-wrap gap-3 text-sm">
                {visits.map((visit) => (
                  <li key={visit.id}>
                    <Link className="text-link" href={`${base}/planes#plan-${visit.id}`}>
                      {visit.title} · {visit.visited_on && formatDate(visit.visited_on)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {items ? (
              <MemoryGrid memories={items} groups={groups} demo={demo} />
            ) : (
              <p className="muted">
                {canContribute
                  ? "Selecciona este lugar al añadir o editar un recuerdo."
                  : "Todavía no hay recuerdos de este lugar."}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
import Link from "next/link";

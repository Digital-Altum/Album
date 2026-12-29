import { getLibrary } from "@/modules/memories/api/library";
import { PageHeading } from "@/shared/components/page-heading";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { EmptyState } from "@/shared/components/empty-state";
import { FavoriteButton } from "@/modules/favorites/components/favorite-button";
import type { Memory } from "@/modules/memories/lib/types";
import { getPlaces } from "../api/queries";
import { CreatePlaceDialog } from "../components/create-place-dialog";
export default async function PlacesPage() {
  const [{ memories, groups, demo }, places] = await Promise.all([getLibrary(), getPlaces()]);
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
        title="Mis lugares"
        description="Visita de nuevo los lugares donde quedaron tus recuerdos."
        action={<CreatePlaceDialog demo={demo} />}
      />
      {places.length === 0 && (
        <EmptyState
          title="Lugares por recordar"
          description="Crea un lugar o escribe su nombre al añadir un recuerdo."
        />
      )}
      {places.map((place) => {
        const items = byPlace.get(place.id);
        return (
          <section
            key={place.id}
            id={`lugar-${place.id}`}
            className="section-rule grid scroll-mt-24 gap-5"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 className="section-title">{place.name}</h2>
              <FavoriteButton
                kind="place"
                id={place.id}
                title={place.name}
                favorite={place.is_favorite}
                demo={demo}
              />
            </div>
            {items ? (
              <MemoryGrid memories={items} groups={groups} demo={demo} />
            ) : (
              <p className="muted">Selecciona este lugar al añadir o editar un recuerdo.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

import "server-only";
import { cache } from "react";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { getSpaceFavorites } from "@/modules/favorites/api/queries";
import { demoPlaces } from "@/modules/memories/lib/demo";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { PlaceRow } from "@/shared/supabase/database";

export const getPlaces = cache(async (constellationId: string) => {
  const { active, demo } = await getSpaceContext(constellationId);
  if (demo) return demoPlaces;

  const db = await serverClient();
  const [places, favorites] = await Promise.all([
    readAll<PlaceRow>(
      (from, to) =>
        db
          .from("places")
          .select("*")
          .eq("space_id", active.id)
          .order("name")
          .order("id")
          .range(from, to),
      "No se pudieron cargar los lugares.",
    ),
    getSpaceFavorites(active.id),
  ]);
  const favoredPlaces = new Set(favorites.map((favorite) => favorite.place_id));
  return places.map((place) => ({ ...place, is_favorite: favoredPlaces.has(place.id) }));
});

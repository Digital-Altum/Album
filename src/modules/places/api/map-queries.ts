import "server-only";
import { serverClient } from "@/shared/supabase/server";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { readAll } from "@/shared/supabase/read-all";
import type { TerritoryRow, TerritoryFavoriteRow } from "@/shared/supabase/database";

export async function getPlaceMap(id: string) {
  const context = await getSpaceContext(id);
  if (context.demo)
    return { territories: [], favorites: [], visits: [], tileKey: null, search: false };
  const db = await serverClient();
  const [territories, favorites, { data: visits, error }] = await Promise.all([
    readAll<TerritoryRow>(
      (a, b) =>
        db
          .from("place_territories")
          .select("*")
          .eq("space_id", id)
          .order("country_code")
          .order("level")
          .order("code")
          .range(a, b),
      "No pudimos cargar el estado de los territorios.",
    ),
    readAll<TerritoryFavoriteRow>(
      (a, b) =>
        db
          .from("territory_favorites")
          .select("*")
          .eq("space_id", id)
          .order("country_code")
          .order("level")
          .order("code")
          .range(a, b),
      "No pudimos cargar los territorios favoritos.",
    ),
    db
      .from("plans")
      .select("id,title,place_id,visited_on,album_id")
      .eq("space_id", id)
      .not("visited_on", "is", null)
      .order("visited_on", { ascending: false }),
  ]);
  if (error) throw new Error("No pudimos cargar las visitas.", { cause: error });
  return {
    territories,
    favorites,
    visits,
    tileKey: process.env.NEXT_PUBLIC_MAPTILER_KEY ?? null,
    search: Boolean(process.env.UNIVERSO_MAPTILER_GEOCODING_KEY),
  };
}

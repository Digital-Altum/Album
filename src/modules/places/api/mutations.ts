import { z } from "zod";
import { browserClient } from "@/shared/supabase/browser";
import { mapPlaceFields, type Territory } from "../lib/map";
import type { PlaceStatus } from "@/shared/supabase/database";

const placeName = z.string().trim().min(1).max(160);

export async function createPlace(spaceId: string, name: string) {
  const parsed = placeName.safeParse(name);
  if (!parsed.success) throw new Error("Escribe un nombre de hasta 160 caracteres.");

  const { error } = await browserClient()
    .from("places")
    .insert({ name: parsed.data, space_id: spaceId });
  if (error?.code === "23505") throw new Error("Ya tienes un lugar con ese nombre.");
  if (error) throw new Error("No pudimos guardar el lugar.", { cause: error });
}

export async function saveMapPlace(
  space: string,
  id: string | null,
  fields: z.output<typeof mapPlaceFields>,
) {
  const table = browserClient().from("places");
  const { name, ...details } = fields;
  const { error, data } = id
    ? await table.update(details).eq("space_id", space).eq("id", id).select("id").maybeSingle()
    : await table
        .insert({ space_id: space, name, ...details })
        .select("id")
        .single();
  if (error?.code === "23505")
    throw new Error("Ese lugar ya existe. Selecciónalo en la lista para añadir sus coordenadas.");
  if (error || !data) throw new Error("No pudimos guardar el lugar.", { cause: error });
}

export async function setTerritoryStatus(space: string, territory: Territory, status: PlaceStatus) {
  const { error } = await browserClient().rpc("save_territory_status", {
    p_space: space,
    p_country: territory.country_code,
    p_level: territory.level,
    p_code: territory.code,
    p_name: territory.name,
    p_status: status,
  });
  if (error) throw new Error("No pudimos actualizar el territorio.", { cause: error });
}

export async function setTerritoryFavorite(space: string, territory: Territory, value: boolean) {
  const table = browserClient().from("territory_favorites");
  const key = {
    space_id: space,
    country_code: territory.country_code,
    level: territory.level,
    code: territory.code,
  };
  const { error } = value
    ? await table.upsert(key, {
        onConflict: "user_id,space_id,country_code,level,code",
        ignoreDuplicates: true,
      })
    : await table.delete().match(key);
  if (error) throw new Error("No pudimos guardar el favorito.", { cause: error });
}

import { browserClient } from "@/shared/supabase/browser";

const tables = { memory: "memories", album: "memory_groups", place: "places" } as const;

export type FavoriteKind = keyof typeof tables;

export async function setFavorite(kind: FavoriteKind, id: string, value: boolean) {
  const { data, error } = await browserClient()
    .from(tables[kind])
    .update({ is_favorite: value })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos actualizar el favorito.", { cause: error });
}

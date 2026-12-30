import { browserClient } from "@/shared/supabase/browser";

const columns = { memory: "memory_id", album: "group_id", place: "place_id" } as const;

export type FavoriteKind = keyof typeof columns;

export async function setFavorite(spaceId: string, kind: FavoriteKind, id: string, value: boolean) {
  const table = browserClient().from("space_favorites");
  const column = columns[kind];
  const favorite = {
    space_id: spaceId,
    memory_id: kind === "memory" ? id : null,
    group_id: kind === "album" ? id : null,
    place_id: kind === "place" ? id : null,
  };
  const { error } = value
    ? await table.upsert(favorite, {
        onConflict: "user_id,space_id,memory_id,group_id,place_id",
        ignoreDuplicates: true,
      })
    : await table.delete().eq("space_id", spaceId).eq(column, id);
  if (error) throw new Error("No pudimos actualizar el favorito.", { cause: error });
}

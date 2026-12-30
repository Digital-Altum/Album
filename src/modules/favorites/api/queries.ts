import "server-only";
import { cache } from "react";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { FavoriteRow } from "@/shared/supabase/database";

export const getSpaceFavorites = cache(async (spaceId: string) => {
  const db = await serverClient();
  return readAll<FavoriteRow>(
    (from, to) =>
      db.from("space_favorites").select("*").eq("space_id", spaceId).order("id").range(from, to),
    "No pudimos cargar tus favoritos.",
  );
});

import "server-only";
import { cache } from "react";
import { requireSession } from "@/modules/auth/api/session";
import { demoPlaces } from "@/modules/memories/lib/demo";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { PlaceRow } from "@/shared/supabase/database";

export const getPlaces = cache(async () => {
  const session = await requireSession();
  if (session.demo) return demoPlaces;

  const db = await serverClient();
  return readAll<PlaceRow>(
    (from, to) => db.from("places").select("*").order("name").order("id").range(from, to),
    "No se pudieron cargar los lugares.",
  );
});

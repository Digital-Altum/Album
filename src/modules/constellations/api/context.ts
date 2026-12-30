import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/modules/auth/api/session";
import type { SpaceRow } from "@/shared/supabase/database";
import { supabaseConfig } from "@/shared/supabase/config";
import { serverClient } from "@/shared/supabase/server";
import type { SpaceContext } from "../lib/context";

const demoSpace: SpaceRow = {
  id: "demo",
  name: "Constelación de muestra",
  description: "",
  avatar: "stars",
  role: "owner",
  cover_path: null,
};

export const listConstellations = cache(async () => {
  if (!supabaseConfig) return { spaces: [demoSpace], userId: null, demo: true };
  const db = await serverClient();
  const [session, result] = await Promise.all([requireSession(), db.rpc("list_my_spaces")]);
  if (result.error)
    throw new Error("No pudimos cargar tus constelaciones.", { cause: result.error });
  return { spaces: result.data, userId: session.user?.id ?? null, demo: false };
});

export const getSpaceContext = cache(async (id: string): Promise<SpaceContext> => {
  const list = await listConstellations();
  const active = list.spaces.find((space) => space.id === id);
  if (!active) notFound();
  return { ...list, active };
});

export async function getCoverUrls(spaces: SpaceRow[]) {
  const urls = new Map<string, string>();
  const paths = spaces.flatMap((space) => (space.cover_path ? [space.cover_path] : []));
  if (!paths.length) return urls;
  const db = await serverClient();
  for (let index = 0; index < paths.length; index += 100) {
    const { data } = await db.storage
      .from("constellation-covers")
      .createSignedUrls(paths.slice(index, index + 100), 300);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
  }
  return urls;
}

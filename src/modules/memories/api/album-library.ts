import "server-only";
import { notFound } from "next/navigation";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { spaceId as spaceIdSchema } from "@/modules/constellations/lib/validation";
import { serverClient } from "@/shared/supabase/server";
import { readAll } from "@/shared/supabase/read-all";
import type { MemberRow } from "@/shared/supabase/database";
import { demoLibrary } from "../lib/demo";
import { galleryDetails } from "./gallery";

export async function getAlbumLibrary(spaceId: string, albumId: string) {
  const { demo } = await getSpaceContext(spaceId);
  if (demo) return { demo, groups: demoLibrary.groups };
  if (!spaceIdSchema.safeParse(albumId).success) notFound();
  const db = await serverClient();
  const [members, favorite] = await Promise.all([
    readAll<MemberRow>(
      (a, b) =>
        db
          .from("group_members")
          .select("*")
          .eq("space_id", spaceId)
          .eq("group_id", albumId)
          .order("memory_id")
          .range(a, b),
      "No se pudieron cargar los recuerdos del álbum.",
    ),
    db
      .from("space_favorites")
      .select("group_id")
      .eq("space_id", spaceId)
      .eq("group_id", albumId)
      .maybeSingle(),
  ]);
  if (favorite.error)
    throw new Error("No se pudo comprobar el favorito.", { cause: favorite.error });
  const batches = Array.from({ length: Math.ceil(members.length / 50) }, (_, i) =>
    members.slice(i * 50, i * 50 + 50).map((member) => member.memory_id),
  );
  const results = await Promise.all(
    batches.map((ids) => db.from("memories").select("*").eq("space_id", spaceId).in("id", ids)),
  );
  const failure = results.find((result) => result.error);
  if (failure)
    throw new Error("No se pudieron cargar los recuerdos del álbum.", { cause: failure.error });
  const rows = results
    .flatMap(({ data }) => data ?? [])
    .sort((a, b) => b.captured_on.localeCompare(a.captured_on) || a.id.localeCompare(b.id));
  const { memories, groups } = await galleryDetails(db, spaceId, rows);
  return {
    demo,
    groups: groups.map((group) => ({
      ...group,
      is_favorite: group.id === albumId && Boolean(favorite.data),
      memories: group.id === albumId ? memories : [],
    })),
  };
}

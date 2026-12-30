import "server-only";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { demoLibrary } from "@/modules/memories/lib/demo";
import { signMemoryMedia } from "@/modules/memories/api/sign-memory-media";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";

export async function getAlbumCards(
  spaceId: string,
  { limit, favoritesOnly = false }: { limit?: number; favoritesOnly?: boolean } = {},
) {
  const { demo } = await getSpaceContext(spaceId);
  if (demo) {
    const groups = demoLibrary.groups.filter((group) => !favoritesOnly || group.is_favorite);
    return { demo, groups: groups.slice(0, limit ?? groups.length) };
  }
  const db = await serverClient();
  const rows = await readAll(
    (a, b) =>
      db
        .rpc("constellation_album_cards", {
          p_space: spaceId,
          p_limit: limit,
          p_favorites_only: favoritesOnly,
        })
        .range(a, b),
    "No se pudieron cargar los álbumes.",
  );
  const covers = await signMemoryMedia(
    db,
    rows.flatMap(({ cover }) => (cover ? [cover] : [])),
  );
  const byId = new Map(covers.map((cover) => [cover.id, cover]));
  return {
    demo,
    groups: rows.map(({ cover, memory_count, ...album }) => {
      const media = cover ? byId.get(cover.id) : undefined;
      return {
        ...album,
        membershipAuthors: {},
        memoryCount: Number(memory_count),
        memories: media ? [media] : [],
      };
    }),
  };
}

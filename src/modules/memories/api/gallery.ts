import "server-only";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { serverClient } from "@/shared/supabase/server";
import { readAll } from "@/shared/supabase/read-all";
import type { GroupRow, MemberRow, MemoryRow } from "@/shared/supabase/database";
import { demoLibrary } from "../lib/demo";
import { signMemoryMedia } from "./sign-memory-media";

const pageSize = 24;

export async function galleryDetails(
  db: Awaited<ReturnType<typeof serverClient>>,
  spaceId: string,
  rows: MemoryRow[],
) {
  const ids = [...new Set(rows.map(({ id }) => id))];
  const batches = Array.from({ length: Math.ceil(ids.length / 50) }, (_, index) =>
    ids.slice(index * 50, index * 50 + 50),
  );
  const [groups, memberships, favorites, signed] = await Promise.all([
    readAll<GroupRow>(
      (a, b) =>
        db
          .from("memory_groups")
          .select("*")
          .eq("space_id", spaceId)
          .order("title")
          .order("id")
          .range(a, b),
      "No se pudieron cargar los álbumes.",
    ),
    Promise.all(
      batches.map((batch) =>
        readAll<MemberRow>(
          (a, b) =>
            db
              .from("group_members")
              .select("*")
              .eq("space_id", spaceId)
              .in("memory_id", batch)
              .order("group_id")
              .order("memory_id")
              .range(a, b),
          "No se pudieron cargar los vínculos.",
        ),
      ),
    ),
    Promise.all(
      batches.map((batch) =>
        db
          .from("space_favorites")
          .select("memory_id")
          .eq("space_id", spaceId)
          .in("memory_id", batch),
      ),
    ),
    signMemoryMedia(db, rows),
  ]);
  const failed = favorites.find((result) => result.error);
  if (failed) throw new Error("No se pudieron cargar los favoritos.", { cause: failed.error });
  const favoriteIds = new Set(
    favorites.flatMap(({ data }) =>
      (data ?? []).flatMap(({ memory_id }) => (memory_id ? [memory_id] : [])),
    ),
  );
  const authors = new Map<string, Record<string, string>>();
  for (const link of memberships.flat()) {
    const groupAuthors = authors.get(link.group_id) ?? {};
    groupAuthors[link.memory_id] = link.user_id;
    authors.set(link.group_id, groupAuthors);
  }
  return {
    groups: groups.map((group) => ({
      ...group,
      memories: [],
      membershipAuthors: authors.get(group.id) ?? {},
    })),
    memories: signed.map((memory) => ({ ...memory, is_favorite: favoriteIds.has(memory.id) })),
  };
}

export async function getMemoryGallery(
  spaceId: string,
  {
    page = 1,
    query = "",
    memoryId,
    favoritesOnly = false,
  }: { page?: number; query?: string; memoryId?: string; favoritesOnly?: boolean },
) {
  const { demo } = await getSpaceContext(spaceId);
  const start = (page - 1) * pageSize;
  if (demo) {
    const rows = demoLibrary.memories.filter(
      (memory) =>
        (!favoritesOnly || memory.is_favorite) &&
        (!memoryId || memory.id === memoryId) &&
        memory.title.toLowerCase().includes(query.toLowerCase()),
    );
    return {
      demo,
      groups: demoLibrary.groups,
      memories: rows.slice(start, start + pageSize),
      hasNext: rows.length > start + pageSize,
    };
  }
  const db = await serverClient();
  const rows = favoritesOnly
    ? db.rpc("constellation_favorite_memories", { p_space: spaceId })
    : db.from("memories").select("*").eq("space_id", spaceId);
  if (memoryId) rows.eq("id", memoryId);
  if (query) rows.ilike("title", `%${query.replace(/[\\%_*]/g, "\\$&")}%`);
  const result = await rows
    .order("captured_on", { ascending: false })
    .order("id")
    .range(start, start + pageSize);
  if (result.error)
    throw new Error("No se pudieron cargar los recuerdos.", { cause: result.error });
  return {
    demo,
    hasNext: result.data.length > pageSize,
    ...(await galleryDetails(db, spaceId, result.data.slice(0, pageSize))),
  };
}

export async function getDashboardMemories(spaceId: string, today: string) {
  const { demo } = await getSpaceContext(spaceId);
  if (demo) {
    const { memories, groups } = demoLibrary;
    return {
      memories: memories.slice(0, 6),
      groups,
      hero: memories.find(({ id }) => id === "2"),
      featured: memories.find(({ id }) => id === "3"),
      onThisDay: memories
        .filter(({ captured_on }) => captured_on < today && captured_on.slice(5) === today.slice(5))
        .slice(0, 2),
      favorites: memories.filter(({ is_favorite }) => is_favorite).slice(0, 4),
      demo,
    };
  }
  const db = await serverClient();
  const ordered = () =>
    db
      .from("memories")
      .select("*")
      .eq("space_id", spaceId)
      .order("captured_on", { ascending: false })
      .order("id");
  const [recent, stories, specialDay, favored] = await Promise.all([
    ordered().limit(6),
    ordered().neq("story", "").limit(2),
    db.rpc("constellation_memory_anniversaries", { p_space: spaceId, p_on: today }),
    db
      .rpc("constellation_favorite_memories", { p_space: spaceId })
      .order("captured_on", { ascending: false })
      .order("id")
      .limit(4),
  ]);
  const failure = [recent, stories, specialDay, favored].find(({ error }) => error);
  if (failure)
    throw new Error("No se pudieron cargar los recuerdos de inicio.", { cause: failure.error });
  const featuredRow = stories.data?.find(({ id }) => id !== recent.data?.[0]?.id);
  const rows = new Map(
    [
      ...(recent.data ?? []),
      ...(specialDay.data ?? []),
      ...(favored.data ?? []),
      ...(featuredRow ? [featuredRow] : []),
    ].map((row) => [row.id, row]),
  );
  const { groups, memories } = await galleryDetails(db, spaceId, [...rows.values()]);
  const byId = new Map(memories.map((memory) => [memory.id, memory]));
  const resolve = (items: MemoryRow[] | null) =>
    (items ?? []).flatMap(({ id }) => {
      const memory = byId.get(id);
      return memory ? [memory] : [];
    });
  return {
    demo,
    groups,
    memories: resolve(recent.data),
    hero: byId.get(recent.data?.[0]?.id ?? ""),
    featured: byId.get(featuredRow?.id ?? ""),
    onThisDay: resolve(specialDay.data),
    favorites: resolve(favored.data),
  };
}

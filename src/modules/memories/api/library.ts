import "server-only";
import { cache } from "react";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { getSpaceFavorites } from "@/modules/favorites/api/queries";
import { serverClient } from "@/shared/supabase/server";
import { readAll } from "@/shared/supabase/read-all";
import type { GroupRow, MemoryRow, MemberRow } from "@/shared/supabase/database";
import type { Library } from "../lib/types";
import { demoLibrary } from "../lib/demo";
import { memoryDisplayPath } from "../lib/media";
export const getLibrary = cache(async (constellationId: string): Promise<Library> => {
  const { active, demo } = await getSpaceContext(constellationId);
  if (demo) return demoLibrary;
  const db = await serverClient();
  const [rows, groups, members, favorites] = await Promise.all([
    readAll<MemoryRow>(
      (a, b) =>
        db
          .from("memories")
          .select("*")
          .eq("space_id", active.id)
          .order("captured_on", { ascending: false })
          .order("id")
          .range(a, b),
      "No se pudieron cargar los recuerdos.",
    ),
    readAll<GroupRow>(
      (a, b) =>
        db
          .from("memory_groups")
          .select("*")
          .eq("space_id", active.id)
          .order("created_at", { ascending: false })
          .order("id")
          .range(a, b),
      "No se pudieron cargar los álbumes.",
    ),
    readAll<MemberRow>(
      (a, b) =>
        db
          .from("group_members")
          .select("*")
          .eq("space_id", active.id)
          .order("group_id")
          .order("memory_id")
          .range(a, b),
      "No se pudieron cargar los recuerdos de los álbumes.",
    ),
    getSpaceFavorites(active.id),
  ]);
  const urls = new Map<string, string>();
  const paths = [...new Set(rows.map((row) => memoryDisplayPath(row.storage_path, row.mime_type)))];
  for (let i = 0; i < paths.length; i += 100) {
    const { data, error } = await db.storage
      .from("memories")
      .createSignedUrls(paths.slice(i, i + 100), 300);
    if (error) throw new Error("No se pudieron obtener los archivos privados.");
    data?.forEach((item) => {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    });
  }
  const favoredMemories = new Set(favorites.map((favorite) => favorite.memory_id));
  const favoredGroups = new Set(favorites.map((favorite) => favorite.group_id));
  const memories = rows.map((row) => ({
    ...row,
    is_favorite: favoredMemories.has(row.id),
    url: urls.get(memoryDisplayPath(row.storage_path, row.mime_type)) ?? null,
  }));
  const byId = new Map(memories.map((m) => [m.id, m]));
  const grouped = new Map<string, typeof memories>();
  const membershipAuthors = new Map<string, Record<string, string>>();
  for (const member of members) {
    const memory = byId.get(member.memory_id);
    if (memory) {
      const items = grouped.get(member.group_id) ?? [];
      items.push(memory);
      grouped.set(member.group_id, items);
      const authors = membershipAuthors.get(member.group_id) ?? {};
      authors[member.memory_id] = member.user_id;
      membershipAuthors.set(member.group_id, authors);
    }
  }
  return {
    memories,
    groups: groups.map((g) => ({
      ...g,
      is_favorite: favoredGroups.has(g.id),
      membershipAuthors: membershipAuthors.get(g.id) ?? {},
      memories: (grouped.get(g.id) ?? []).sort((a, b) =>
        b.captured_on.localeCompare(a.captured_on),
      ),
    })),
    members,
    demo: false,
  };
});

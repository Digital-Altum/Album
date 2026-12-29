import "server-only";
import { cache } from "react";
import { requireSession } from "@/modules/auth/api/session";
import { serverClient } from "@/shared/supabase/server";
import { readAll } from "@/shared/supabase/read-all";
import type { GroupRow, MemoryRow, MemberRow } from "@/shared/supabase/database";
import type { Library } from "../lib/types";
import { demoLibrary } from "../lib/demo";
import { memoryDisplayPath } from "../lib/media";
export const getLibrary = cache(async (): Promise<Library> => {
  const session = await requireSession();
  if (session.demo) return demoLibrary;
  const db = await serverClient();
  const uid = session.user!.id;
  const [rows, groups, members] = await Promise.all([
    readAll<MemoryRow>(
      (a, b) =>
        db
          .from("memories")
          .select("*")
          .eq("user_id", uid)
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
          .eq("user_id", uid)
          .eq("kind", "album")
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
          .eq("user_id", uid)
          .order("group_id")
          .order("memory_id")
          .range(a, b),
      "No se pudieron cargar los recuerdos de los álbumes.",
    ),
  ]);
  const urls = new Map<string, string>();
  for (let i = 0; i < rows.length; i += 100) {
    const { data, error } = await db.storage.from("memories").createSignedUrls(
      rows.slice(i, i + 100).map((row) => memoryDisplayPath(row.storage_path, row.mime_type)),
      3600,
    );
    if (error) throw new Error("No se pudieron obtener los archivos privados.");
    data?.forEach((item) => {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    });
  }
  const memories = rows.map((row) => ({
    ...row,
    url: urls.get(memoryDisplayPath(row.storage_path, row.mime_type)) ?? null,
  }));
  const byId = new Map(memories.map((m) => [m.id, m]));
  const grouped = new Map<string, typeof memories>();
  for (const member of members) {
    const memory = byId.get(member.memory_id);
    if (memory) {
      const items = grouped.get(member.group_id) ?? [];
      items.push(memory);
      grouped.set(member.group_id, items);
    }
  }
  return {
    memories,
    groups: groups.map((g) => ({
      ...g,
      memories: (grouped.get(g.id) ?? []).sort((a, b) =>
        b.captured_on.localeCompare(a.captured_on),
      ),
    })),
    members,
    demo: false,
  };
});

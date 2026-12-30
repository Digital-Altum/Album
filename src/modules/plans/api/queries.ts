import "server-only";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { memoryDisplayPath } from "@/modules/memories/lib/media";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { PlanMemoryRow, PlanRow } from "@/shared/supabase/database";

export async function getPlans(spaceId: string) {
  const context = await getSpaceContext(spaceId);
  if (context.demo) return null;
  const db = await serverClient();
  const [plans, links, places, albums, recent, people, draws] = await Promise.all([
    readAll<PlanRow>(
      (a, b) =>
        db
          .from("plans")
          .select("*")
          .eq("space_id", spaceId)
          .order("created_at", { ascending: false })
          .order("id")
          .range(a, b),
      "No pudimos cargar los planes.",
    ),
    readAll<PlanMemoryRow>(
      (a, b) =>
        db
          .from("plan_memories")
          .select("*")
          .eq("space_id", spaceId)
          .order("plan_id")
          .order("memory_id")
          .range(a, b),
      "No pudimos cargar los vínculos de los planes.",
    ),
    db.from("places").select("id,name").eq("space_id", spaceId).order("name"),
    db.from("memory_groups").select("id,title").eq("space_id", spaceId).order("title"),
    db
      .from("memories")
      .select("id,title,media_type,mime_type,storage_path")
      .eq("space_id", spaceId)
      .order("captured_on", { ascending: false })
      .order("id")
      .limit(120),
    db.rpc("constellation_members", { p_space: spaceId }),
    db
      .from("plan_draws")
      .select("*")
      .eq("space_id", spaceId)
      .order("accepted_at", { ascending: false })
      .order("id")
      .limit(50),
  ]);
  const error = places.error ?? albums.error ?? recent.error ?? people.error ?? draws.error;
  if (error) throw new Error("No pudimos cargar los detalles de los planes.", { cause: error });
  const selected = new Set([
    ...links.map((row) => row.memory_id),
    ...plans.flatMap((plan) => (plan.cover_memory_id ? [plan.cover_memory_id] : [])),
  ]);
  const memories = new Map(recent.data?.map((memory) => [memory.id, memory]));
  const missing = [...selected].filter((id) => !memories.has(id));
  for (let offset = 0; offset < missing.length; offset += 100) {
    const result = await db
      .from("memories")
      .select("id,title,media_type,mime_type,storage_path")
      .eq("space_id", spaceId)
      .in("id", missing.slice(offset, offset + 100));
    if (result.error)
      throw new Error("No pudimos cargar los recuerdos vinculados.", { cause: result.error });
    for (const memory of result.data) memories.set(memory.id, memory);
  }

  const covers = new Set(plans.map((plan) => plan.cover_memory_id));
  const coverPaths = new Map(
    [...memories.values()]
      .filter((memory) => covers.has(memory.id))
      .map((memory) => [memory.id, memoryDisplayPath(memory.storage_path, memory.mime_type)]),
  );
  const urls = new Map<string, string>();
  const paths = [...new Set(coverPaths.values())];
  for (let offset = 0; offset < paths.length; offset += 100) {
    const { data } = await db.storage
      .from("memories")
      .createSignedUrls(paths.slice(offset, offset + 100), 300);
    for (const item of data ?? [])
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  const memoryIds = new Map<string, string[]>();
  for (const link of links) {
    const ids = memoryIds.get(link.plan_id) ?? [];
    ids.push(link.memory_id);
    memoryIds.set(link.plan_id, ids);
  }
  return {
    plans: plans.map((plan) => ({
      ...plan,
      memoryIds: memoryIds.get(plan.id) ?? [],
      coverUrl: urls.get(coverPaths.get(plan.cover_memory_id ?? "") ?? "") ?? null,
    })),
    resources: {
      places: places.data ?? [],
      albums: albums.data ?? [],
      memories: [...memories.values()].map(({ id, title, media_type }) => ({
        id,
        title,
        media_type,
      })),
      people: people.data ?? [],
    },
    draws: draws.data ?? [],
  };
}

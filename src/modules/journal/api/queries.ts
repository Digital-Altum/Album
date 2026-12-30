import "server-only";
import { notFound } from "next/navigation";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { memoryDisplayPath } from "@/modules/memories/lib/media";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { JournalEntryRow } from "@/shared/supabase/database";

async function getResources(space: string) {
  const db = await serverClient();
  const [memories, boards] = await Promise.all([
    db
      .from("memories")
      .select("id,title")
      .eq("space_id", space)
      .order("captured_on", { ascending: false })
      .limit(100),
    db
      .from("whiteboards")
      .select("id,title")
      .eq("space_id", space)
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);
  if (memories.error || boards.error)
    throw new Error("No pudimos cargar los recuerdos del diario.", {
      cause: memories.error ?? boards.error,
    });
  return { memories: memories.data ?? [], boards: boards.data ?? [] };
}

export async function getJournal(space: string) {
  const context = await getSpaceContext(space);
  if (context.demo) return null;
  const db = await serverClient();
  const [entries, resources] = await Promise.all([
    readAll<JournalEntryRow>(
      (a, b) =>
        db
          .from("journal_entries")
          .select("*")
          .eq("space_id", space)
          .order("entry_on", { ascending: false })
          .order("id")
          .range(a, b),
      "No pudimos cargar el diario.",
    ),
    getResources(space),
  ]);
  return { entries, resources };
}

export async function getJournalEntry(space: string, id: string) {
  const context = await getSpaceContext(space);
  if (context.demo || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await serverClient();
  const [entry, links, comments, resources] = await Promise.all([
    db.from("journal_entries").select("*").eq("space_id", space).eq("id", id).maybeSingle(),
    db.from("journal_memories").select("memory_id").eq("space_id", space).eq("entry_id", id),
    db
      .from("journal_comments")
      .select("*")
      .eq("space_id", space)
      .eq("entry_id", id)
      .order("created_at"),
    getResources(space),
  ]);
  const error = entry.error ?? links.error ?? comments.error;
  if (error) throw new Error("No pudimos abrir esta entrada.", { cause: error });
  if (!entry.data) notFound();
  const memoryIds = (links.data ?? []).map(({ memory_id }) => memory_id);
  const assets = memoryIds.length
    ? await db
        .from("memories")
        .select("id,title,media_type,mime_type,storage_path")
        .eq("space_id", space)
        .in("id", memoryIds)
    : null;
  const paths = new Map(
    (assets?.data ?? []).map((row) => [row.id, memoryDisplayPath(row.storage_path, row.mime_type)]),
  );
  const urls = paths.size
    ? await db.storage.from("memories").createSignedUrls([...new Set(paths.values())], 300)
    : null;
  const byPath = new Map(urls?.data?.map((item) => [item.path, item.signedUrl]));
  const photos = (assets?.data ?? []).map(({ id, title, media_type }) => ({
    id,
    title,
    media_type,
    url: byPath.get(paths.get(id) ?? "") ?? null,
  }));
  return {
    entry: entry.data,
    comments: comments.data ?? [],
    photos,
    memoryIds,
    resources: {
      ...resources,
      memories: [
        ...new Map(
          [...resources.memories, ...photos].map(({ id, title }) => [id, { id, title }]),
        ).values(),
      ],
    },
  };
}

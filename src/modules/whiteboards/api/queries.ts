import "server-only";
import { notFound } from "next/navigation";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { memoryDisplayPath } from "@/modules/memories/lib/media";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { WhiteboardItemRow, WhiteboardRow } from "@/shared/supabase/database";
import { readItem } from "../lib/board";

export async function listWhiteboards(space: string) {
  const context = await getSpaceContext(space);
  if (context.demo) return null;
  const db = await serverClient();
  const boards = await readAll<WhiteboardRow>(
    (a, b) =>
      db
        .from("whiteboards")
        .select("*")
        .eq("space_id", space)
        .order("updated_at", { ascending: false })
        .order("id")
        .range(a, b),
    "No pudimos cargar las pizarras.",
  );
  if (!boards.length) return { boards, items: [] };
  const { data } = await db
    .from("whiteboard_items")
    .select("*")
    .eq("space_id", space)
    .not("body", "is", null)
    .order("rank", { ascending: false })
    .limit(200);
  return { boards, items: (data ?? []).map(readItem).filter((item) => item !== null) };
}

export async function getWhiteboard(space: string, id: string) {
  const context = await getSpaceContext(space);
  if (context.demo || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await serverClient();
  const [{ data: board, error }, rows, { data: people, error: peopleError }, recent] =
    await Promise.all([
      db.from("whiteboards").select("*").eq("space_id", space).eq("id", id).maybeSingle(),
      readAll<WhiteboardItemRow>(
        (a, b) =>
          db
            .from("whiteboard_items")
            .select("*")
            .eq("space_id", space)
            .eq("board_id", id)
            .order("rank")
            .order("id")
            .range(a, b),
        "No pudimos cargar los trazos.",
      ),
      db.rpc("whiteboard_collaborators", { p_space: space, p_board: id }),
      db
        .from("memories")
        .select("id,title,mime_type,storage_path")
        .eq("space_id", space)
        .eq("media_type", "photo")
        .order("captured_on", { ascending: false })
        .limit(60),
    ]);
  if (error || peopleError || recent.error)
    throw new Error("No pudimos abrir la pizarra.", {
      cause: error ?? peopleError ?? recent.error,
    });
  if (!board) notFound();
  const items = rows.map(readItem).filter((item) => item !== null);
  const photos = new Map(recent.data?.map((photo) => [photo.id, photo]));
  const missing = [
    ...new Set(
      items.flatMap(({ memory_id }) => (memory_id && !photos.has(memory_id) ? [memory_id] : [])),
    ),
  ];
  for (let offset = 0; offset < missing.length; offset += 100) {
    const { data } = await db
      .from("memories")
      .select("id,title,mime_type,storage_path")
      .eq("space_id", space)
      .in("id", missing.slice(offset, offset + 100));
    for (const photo of data ?? []) photos.set(photo.id, photo);
  }
  const imagePaths = new Map(
    [...photos.values()].map((photo) => [
      photo.id,
      memoryDisplayPath(photo.storage_path, photo.mime_type),
    ]),
  );
  const paths = [...new Set(imagePaths.values())];
  const urls = new Map<string, string>();
  for (let offset = 0; offset < paths.length; offset += 100) {
    const { data } = await db.storage
      .from("memories")
      .createSignedUrls(paths.slice(offset, offset + 100), 300);
    for (const photo of data ?? [])
      if (photo.path && photo.signedUrl) urls.set(photo.path, photo.signedUrl);
  }
  return {
    board,
    items,
    people: people ?? [],
    photos: [...photos.values()].map(({ id, title }) => ({
      id,
      title,
      url: urls.get(imagePaths.get(id) ?? "") ?? null,
    })),
  };
}

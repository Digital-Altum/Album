import "server-only";
import type { MemoryRow } from "@/shared/supabase/database";
import type { serverClient } from "@/shared/supabase/server";
import { memoryDisplayPath } from "../lib/media";

export async function signMemoryMedia(
  db: Awaited<ReturnType<typeof serverClient>>,
  rows: MemoryRow[],
) {
  const paths = [...new Set(rows.map((row) => memoryDisplayPath(row.storage_path, row.mime_type)))];
  const urls = new Map<string, string>();
  for (let start = 0; start < paths.length; start += 100) {
    const { data, error } = await db.storage
      .from("memories")
      .createSignedUrls(paths.slice(start, start + 100), 300);
    if (error) throw new Error("No se pudieron obtener los archivos privados.", { cause: error });
    for (const media of data ?? []) {
      if (media.path && media.signedUrl) urls.set(media.path, media.signedUrl);
    }
  }
  return rows.map((row) => ({
    ...row,
    is_favorite: false,
    url: urls.get(memoryDisplayPath(row.storage_path, row.mime_type)) ?? null,
  }));
}

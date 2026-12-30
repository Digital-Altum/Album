import { createHeicPreview } from "@/modules/memories/lib/heic-preview";
import { isHeicMimeType, validateFile } from "@/modules/memories/lib/media";
import { browserClient } from "@/shared/supabase/browser";
import { coverExtensions } from "../lib/validation";

export async function prepareCover(file: File) {
  const mime = validateFile(file);
  const image = isHeicMimeType(mime) ? await createHeicPreview(file) : file;
  const extension = Object.entries(coverExtensions).find(([type]) => type === image.type)?.[1];
  if (!extension || image.size > 5 * 1024 * 1024) {
    throw new Error("Usa una foto JPG, PNG, WebP o HEIC que ocupe hasta 5 MB al guardar.");
  }
  return { image, extension };
}

export async function saveCover(
  spaceId: string,
  cover: Awaited<ReturnType<typeof prepareCover>> | null,
) {
  const db = browserClient();
  const path = cover && `${spaceId}/${crypto.randomUUID()}.${cover.extension}`;
  if (cover && path) {
    const upload = await db.storage.from("constellation-covers").upload(path, cover.image, {
      upsert: false,
      contentType: cover.image.type,
    });
    if (upload.error)
      throw new Error("No pudimos subir la foto de portada.", { cause: upload.error });
  }
  const { error } = await db.rpc("set_constellation_cover", { p_space: spaceId, p_path: path });
  if (error) throw new Error("No pudimos guardar la portada.", { cause: error });
}

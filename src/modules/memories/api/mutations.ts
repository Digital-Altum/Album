"use client";

import { browserClient } from "@/shared/supabase/browser";
import { memorySchema } from "../lib/validation";
import { isHeicMimeType, memoryDisplayPath, validateFile } from "../lib/media";
import { createHeicPreview } from "../lib/heic-preview";
import type { z } from "zod";
import type { Memory } from "../lib/types";

type Info = z.infer<typeof memorySchema>;

export async function uploadMemory(spaceId: string, file: File, info: Info, groupId?: string) {
  const mimeType = validateFile(file);
  const values = memorySchema.parse(info);
  const preview = isHeicMimeType(mimeType) ? await createHeicPreview(file) : null;
  const db = browserClient();
  const id = crypto.randomUUID();
  const { data: path, error: reservationError } = await db.rpc("reserve_memory_upload", {
    p_space: spaceId,
    p_id: id,
    p_mime: mimeType,
    p_size: file.size,
  });
  if (reservationError || !path)
    throw new Error("No pudimos preparar la carga en este espacio.", { cause: reservationError });
  const bucket = db.storage.from("memories");
  const original = mimeType === file.type ? file : file.slice(0, file.size, mimeType);
  const displayPath = memoryDisplayPath(path, mimeType);

  try {
    const originalUpload = await bucket.upload(path, original, { upsert: false });
    if (originalUpload.error)
      throw new Error("No pudimos subir el original.", { cause: originalUpload.error });
    if (preview) {
      const previewUpload = await bucket.upload(displayPath, preview, { upsert: false });
      if (previewUpload.error)
        throw new Error("No pudimos subir la vista previa.", { cause: previewUpload.error });
    }
    const parameters = {
      p_space: spaceId,
      p_id: id,
      p_title: values.title,
      p_story: values.story,
      p_location: values.location,
      p_captured_on: values.captured_on,
      p_group: groupId ?? null,
    };
    let result = await db.rpc("finish_memory_upload", parameters);
    if (result.error && !result.error.code)
      result = await db.rpc("finish_memory_upload", parameters);
    if (result.error)
      throw new Error("No pudimos guardar el recuerdo en este espacio.", { cause: result.error });
  } catch (error) {
    const cancellation = await db.rpc("cancel_memory_upload", { p_space: spaceId, p_id: id });
    if (cancellation.data) {
      const cleanup = await bucket.remove(preview ? [path, displayPath] : [path]);
      if (cleanup.error)
        throw new Error("La carga quedó cancelada y la limpieza del archivo quedó pendiente.", {
          cause: error,
        });
    }
    throw error;
  }
}

export async function updateMemory(spaceId: string, id: string, info: Omit<Info, "location">) {
  const { data, error } = await browserClient()
    .from("memories")
    .update(memorySchema.omit({ location: true }).parse(info))
    .eq("space_id", spaceId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos editar el recuerdo.", { cause: error });
}

export async function removeMemory(memory: Memory) {
  const { data, error } = await browserClient()
    .from("memories")
    .delete()
    .eq("space_id", memory.space_id)
    .eq("id", memory.id)
    .select("id")
    .maybeSingle();
  if (error || !data)
    throw new Error("No pudimos retirar el recuerdo del espacio.", { cause: error });
}

export async function transferMemory(memory: Memory, destination: string, move: boolean) {
  const { error } = await browserClient().rpc("transfer_memory", {
    p_from: memory.space_id,
    p_memory: memory.id,
    p_to: destination,
    p_move: move,
  });
  if (error?.code === "22023" || error?.code === "23503")
    throw new Error("Quita los vínculos del recuerdo con álbumes o planes antes de trasladarlo.");
  if (error) throw new Error("No pudimos aplicar el cambio entre espacios.", { cause: error });
}

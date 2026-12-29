"use client";
import { browserClient } from "@/shared/supabase/browser";
import { memorySchema } from "../lib/validation";
import { isHeicMimeType, memoryDisplayPath, validateFile } from "../lib/media";
import { createHeicPreview } from "../lib/heic-preview";
import type { z } from "zod";
import type { Memory } from "../lib/types";
type Info = z.infer<typeof memorySchema>;
export async function uploadMemory(file: File, info: Info, groupId?: string) {
  const mimeType = validateFile(file);
  const values = memorySchema.parse(info);
  const db = browserClient();
  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser();
  if (authError || !user) throw new Error("Inicia sesión nuevamente.");
  const id = crypto.randomUUID(),
    path = `${user.id}/${id}/original`;
  const preview = isHeicMimeType(mimeType) ? await createHeicPreview(file) : null;
  const bucket = db.storage.from("memories");
  const original = mimeType === file.type ? file : file.slice(0, file.size, mimeType);
  const { error: uploadError } = await bucket.upload(path, original, { upsert: false });
  if (uploadError) throw new Error(uploadError.message);
  const uploadedPaths = [path];

  try {
    if (preview) {
      const previewPath = memoryDisplayPath(path, mimeType);
      const { error } = await bucket.upload(previewPath, preview, { upsert: false });
      if (error) throw new Error(error.message);
      uploadedPaths.push(previewPath);
    }

    const { error } = await db.from("memories").insert({
      ...values,
      id,
      user_id: user.id,
      storage_path: path,
      size_bytes: file.size,
      mime_type: mimeType,
      media_type: mimeType.startsWith("video/") ? "video" : "photo",
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    const { error: cleanupError } = await bucket.remove(uploadedPaths);
    if (!cleanupError) throw error;
    throw new Error(
      "No se pudo guardar el recuerdo ni limpiar los archivos cargados. Revisa Storage.",
      { cause: error },
    );
  }
  if (groupId) {
    const { error } = await db
      .from("group_members")
      .insert({ group_id: groupId, memory_id: id, user_id: user.id });
    if (error) return { warning: "El recuerdo se guardó, pero no se pudo añadir al álbum." };
  }
  return { warning: null };
}
export async function updateMemory(id: string, info: Info) {
  const { error } = await browserClient()
    .from("memories")
    .update(memorySchema.parse(info))
    .eq("id", id);
  if (error) throw new Error(error.message);
}
export async function removeMemory(memory: Memory) {
  const db = browserClient();
  const paths = new Set([
    memory.storage_path,
    memoryDisplayPath(memory.storage_path, memory.mime_type),
  ]);
  const { error } = await db.storage.from("memories").remove([...paths]);
  if (error) throw new Error(error.message);
  const result = await db.from("memories").delete().eq("id", memory.id);
  if (result.error)
    throw new Error(
      "Archivo eliminado, pero no se pudo borrar su registro. Reintenta la eliminación.",
    );
}

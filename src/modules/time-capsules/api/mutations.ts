import { createHeicPreview } from "@/modules/memories/lib/heic-preview";
import { isHeicMimeType, MAX_BYTES, validateFile } from "@/modules/memories/lib/media";
import { browserClient } from "@/shared/supabase/browser";
import type { CapsuleAssetRow } from "@/shared/supabase/database";
import { audioTypes, capsuleFields } from "../lib/capsule";

export async function saveCapsule(
  space: string,
  capsule: string | null,
  fields: unknown,
  recipients: string[],
) {
  const input = capsuleFields.parse(fields);
  const { data, error } = await browserClient().rpc("save_capsule_draft", {
    p_space: space,
    p_capsule: capsule,
    p_title: input.title,
    p_message: input.message,
    p_opens: new Date(input.opens).toISOString(),
    p_recipients: recipients,
  });
  if (error || !data) throw new Error("No pudimos guardar el borrador.", { cause: error });
  return data;
}

export async function removeCapsuleFile(space: string, capsule: string, file: CapsuleAssetRow) {
  const db = browserClient();
  const { error } = await db.rpc("remove_capsule_file", {
    p_space: space,
    p_capsule: capsule,
    p_file: file.id,
  });
  if (error) throw new Error("No pudimos retirar el archivo del borrador.", { cause: error });
  const cleanup = await db.storage
    .from("capsule-files")
    .remove(file.preview_path ? [file.path, file.preview_path] : [file.path]);
  if (cleanup.error)
    throw new Error("El archivo fue retirado. Su limpieza quedó pendiente.", {
      cause: cleanup.error,
    });
}

export async function uploadCapsuleFile(space: string, capsule: string, file: File) {
  const mime = audioTypes.includes(file.type) ? file.type : validateFile(file);
  if (!file.size || file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 50 MB.");
  const preview = isHeicMimeType(mime) ? await createHeicPreview(file) : null;
  const db = browserClient();
  const { data, error } = await db.rpc("reserve_capsule_file", {
    p_space: space,
    p_capsule: capsule,
    p_filename: file.name,
    p_mime: mime,
    p_bytes: file.size,
  });
  const asset = data?.[0];
  if (error || !asset)
    throw new Error("No pudimos preparar el archivo. Una cápsula admite hasta 12.", {
      cause: error,
    });
  try {
    const bucket = db.storage.from("capsule-files");
    const result = await bucket.upload(
      asset.path,
      file.type === mime ? file : file.slice(0, file.size, mime),
      { upsert: false },
    );
    if (result.error) throw new Error(`No pudimos subir ${file.name}.`, { cause: result.error });
    if (preview && asset.preview_path) {
      const result = await bucket.upload(asset.preview_path, preview, { upsert: false });
      if (result.error)
        throw new Error("No pudimos guardar la vista previa HEIC.", { cause: result.error });
    }
  } catch (error) {
    await removeCapsuleFile(space, capsule, asset);
    throw error;
  }
}

export async function capsuleAction(
  action: "seal_time_capsule" | "open_time_capsule" | "archive_capsule_draft",
  space: string,
  id: string,
) {
  const { error } = await browserClient().rpc(action, { p_space: space, p_capsule: id });
  if (error)
    throw new Error(
      action === "seal_time_capsule" && error.code === "22023"
        ? error.message
        : "No pudimos completar el cambio en la cápsula.",
      { cause: error },
    );
}

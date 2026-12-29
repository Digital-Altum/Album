export const MAX_BYTES = 50 * 1024 * 1024;

export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export function isHeicMimeType(mimeType: string) {
  return mimeType === "image/heic" || mimeType === "image/heif";
}

export function validateFile(file: Pick<File, "name" | "size" | "type">) {
  let mimeType = ACCEPTED_TYPES.find((type) => type === file.type);

  if (!mimeType && (!file.type || file.type === "application/octet-stream")) {
    const extension = file.name.toLowerCase().match(/\.(heic|heif)$/)?.[1];
    if (extension === "heic" || extension === "heif") mimeType = `image/${extension}`;
  }

  if (!mimeType) throw new Error("Formato no compatible: " + file.name);
  if (!file.size || file.size > MAX_BYTES)
    throw new Error("El archivo debe pesar entre 1 byte y 50 MB: " + file.name);

  return mimeType;
}

export function memoryDisplayPath(storagePath: string, mimeType: string) {
  return isHeicMimeType(mimeType)
    ? storagePath.replace(/\/original$/, "/preview.jpg")
    : storagePath;
}

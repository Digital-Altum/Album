import { heicTo } from "heic-to/next";

const MAX_PREVIEW_EDGE = 2048;

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    const bitmap = await heicTo({ blob: data, type: "bitmap" });
    try {
      const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(bitmap.width, bitmap.height));
      const canvas = new OffscreenCanvas(
        Math.max(1, Math.round(bitmap.width * scale)),
        Math.max(1, Math.round(bitmap.height * scale)),
      );
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Canvas no disponible.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      self.postMessage(await canvas.convertToBlob({ type: "image/jpeg", quality: 0.88 }));
    } finally {
      bitmap.close();
    }
  } catch {
    self.postMessage(null);
  }
};

export async function createHeicPreview(file: File) {
  const worker = new Worker(new URL("./heic-preview.worker.ts", import.meta.url));
  const conversionError = `No pudimos preparar la vista de ${file.name}. Verifica que la imagen se pueda abrir e inténtalo nuevamente.`;

  try {
    return await new Promise<Blob>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<Blob | null>) => {
        if (data instanceof Blob) resolve(data);
        else reject(new Error(conversionError));
      };
      worker.onerror = () => reject(new Error(conversionError));
      worker.onmessageerror = () => reject(new Error(conversionError));
      worker.postMessage(file);
    });
  } finally {
    worker.terminate();
  }
}

async function imageData(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Una imagen ya no está disponible. Vuelve a abrir la pizarra.");
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No pudimos preparar una imagen de la pizarra."));
    reader.readAsDataURL(blob);
  });
}

export async function exportBoard(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svg.viewBox.baseVal;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.querySelectorAll("[data-no-export]").forEach((node) => node.remove());
  await Promise.all(
    [...copy.querySelectorAll("image")].map(async (image) => {
      const url = image.getAttribute("href");
      if (url) image.setAttribute("href", await imageData(url));
    }),
  );
  const address = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }),
  );
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No pudimos preparar la exportación.");
    ctx.drawImage(image, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("No pudimos exportar la pizarra."))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(address);
  }
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { memorySchema } from "../src/modules/memories/lib/validation.ts";
import { memoryDisplayPath, validateFile, MAX_BYTES } from "../src/modules/memories/lib/media.ts";
import { localDay, monthLabel } from "../src/modules/memories/lib/dates.ts";
import { filterMemories } from "../src/modules/memories/lib/filters.ts";
const valid = { title: "Un viaje", story: "", location: "Cusco", captured_on: "2026-12-29" };
test("valida título y fecha real", () => {
  assert.equal(memorySchema.parse(valid).title, "Un viaje");
  assert.equal(memorySchema.safeParse({ ...valid, captured_on: "2026-02-30" }).success, false);
  assert.equal(memorySchema.safeParse({ ...valid, title: " " }).success, false);
});
test("archivos válidos y límites", () => {
  assert.doesNotThrow(() =>
    validateFile({ name: "video.mp4", type: "video/mp4", size: MAX_BYTES }),
  );
  assert.throws(() => validateFile({ name: "video.mp4", type: "video/mp4", size: MAX_BYTES + 1 }));
  assert.throws(() => validateFile({ name: "x.exe", type: "application/octet-stream", size: 5 }));
});
test("acepta HEIC y HEIF con o sin MIME informado por el navegador", () => {
  assert.equal(validateFile({ name: "foto.HEIC", type: "", size: 10 }), "image/heic");
  assert.equal(
    validateFile({ name: "foto.heif", type: "application/octet-stream", size: 10 }),
    "image/heif",
  );
  assert.equal(validateFile({ name: "foto", type: "image/heic", size: 10 }), "image/heic");
  assert.throws(() => validateFile({ name: "foto.HEIC", type: "", size: MAX_BYTES + 1 }));
  assert.throws(() => validateFile({ name: "heic", type: "", size: 10 }));
});
test("usa la copia JPEG para HEIC y conserva la ruta de los otros formatos", () => {
  const original = "usuario/recuerdo/original";
  assert.equal(memoryDisplayPath(original, "image/heic"), "usuario/recuerdo/preview.jpg");
  assert.equal(memoryDisplayPath(original, "image/heif"), "usuario/recuerdo/preview.jpg");
  assert.equal(memoryDisplayPath(original, "image/jpeg"), original);
});
test("fecha local de Lima y título de mes", () => {
  assert.equal(localDay(new Date("2026-12-29T02:00:00Z")), "2026-12-28");
  assert.match(monthLabel("2026-12"), /Diciembre/);
});
test("búsqueda ignora tildes y filtra año/tipo", () => {
  const rows = [
    { ...valid, title: "Cumpleaños", media_type: "photo" },
    { ...valid, title: "Viaje a Cusco", media_type: "video", captured_on: "2025-01-01" },
  ] as Parameters<typeof filterMemories>[0];
  assert.equal(filterMemories(rows, { q: "cumpleanos" }).length, 1);
  assert.equal(filterMemories(rows, { year: "2025", type: "video" }).length, 1);
  assert.equal(filterMemories(rows, { year: "2026", type: "video" }).length, 0);
});

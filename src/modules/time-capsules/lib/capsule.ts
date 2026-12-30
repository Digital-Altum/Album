import { z } from "zod";

export const capsuleStates = {
  draft: "Borrador",
  sealed: "Sellada",
  available: "Disponible",
  opened: "Abierta",
} as const;
export const capsuleDate = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Lima",
});
export const capsuleFields = z.object({
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(10000),
  opens: z
    .string()
    .min(1)
    .refine((value) => Number.isFinite(new Date(value).getTime())),
});
export const audioTypes = [
  "audio/mpeg",
  "audio/mp4",
  "audio/webm",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
];

export function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

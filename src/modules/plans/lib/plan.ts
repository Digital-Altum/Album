import { z } from "zod";
import type { ConstellationMember, PlanFields, PlanRow } from "@/shared/supabase/database";

export const categories = [
  "Viajes",
  "Restaurantes",
  "Cafeterías",
  "Películas",
  "Compras",
  "Aventuras",
  "Naturaleza",
  "Otros",
];
export const statusLabels = {
  pending: "Pendiente",
  planned: "Planificado",
  done: "Realizado",
  cancelled: "Cancelado",
} satisfies Record<PlanFields["status"], string>;
export const priorityLabels = { low: "Baja", normal: "Normal", high: "Alta" } satisfies Record<
  PlanFields["priority"],
  string
>;
const optionalId = z.union([z.string().uuid(), z.literal("")]).transform((value) => value || null);
const optionalDate = z
  .union([z.string().date(), z.literal("")])
  .transform((value) => value || null);

export const planFields = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
    category: z.string().trim().min(1).max(40),
    place_id: optionalId,
    target_on: optionalDate,
    visited_on: optionalDate,
    budget: z
      .union([z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/), z.literal("")])
      .transform((value) => (value === "" ? null : Number(value))),
    currency: z
      .union([
        z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z]{3}$/),
        z.literal(""),
      ])
      .transform((value) => value || null),
    priority: z.enum(["low", "normal", "high"]),
    status: z.enum(["pending", "planned", "done", "cancelled"]),
    reference_url: z
      .union([
        z
          .string()
          .trim()
          .url()
          .max(2048)
          .refine((url) => /^https?:\/\//i.test(url)),
        z.literal(""),
      ])
      .transform((value) => (value ? new URL(value).href : null)),
    notes: z.string().trim().max(2000),
    cover_memory_id: optionalId,
    album_id: optionalId,
  })
  .refine(({ budget, currency }) => budget === null || currency !== null, {
    message: "Indica una moneda para el presupuesto.",
    path: ["currency"],
  })
  .refine(({ visited_on, status, place_id }) => !visited_on || (status === "done" && !!place_id), {
    message: "Para guardar una visita, elige un lugar y marca el plan como realizado.",
    path: ["visited_on"],
  })
  .transform((fields) => ({
    ...fields,
    currency: fields.budget === null ? null : fields.currency,
  }));

export type Plan = PlanRow & { memoryIds: string[]; coverUrl: string | null };
export type PlanResources = {
  places: { id: string; name: string }[];
  albums: { id: string; title: string }[];
  memories: { id: string; title: string; media_type: "photo" | "video" }[];
  people: ConstellationMember[];
};

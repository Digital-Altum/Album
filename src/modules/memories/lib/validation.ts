import { z } from "zod";
export const memorySchema = z.object({
  title: z.string().trim().min(1, "Escribe un título.").max(160),
  story: z.string().trim().max(5000),
  location: z.string().trim().max(160),
  captured_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.")
    .refine((v) => {
      const date = new Date(v + "T00:00:00Z");
      return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === v;
    }, "Fecha inválida."),
});

import { z } from "zod";
import { browserClient } from "@/shared/supabase/browser";

const placeName = z.string().trim().min(1).max(160);

export async function createPlace(name: string) {
  const parsed = placeName.safeParse(name);
  if (!parsed.success) throw new Error("Escribe un nombre de hasta 160 caracteres.");

  const { error } = await browserClient().from("places").insert({ name: parsed.data });
  if (error?.code === "23505") throw new Error("Ya tienes un lugar con ese nombre.");
  if (error) throw new Error("No pudimos guardar el lugar.", { cause: error });
}

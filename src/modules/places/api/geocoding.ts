"use server";

import { z } from "zod";
import { requireSession } from "@/modules/auth/api/session";
import type { Pin } from "../lib/map";

const query = z.string().trim().min(3).max(120);
const responseFields = z.object({
  features: z
    .array(
      z.object({
        center: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
        text: z.string(),
        place_name: z.string(),
      }),
    )
    .max(20),
});

export async function searchMapAddress(term: string): Promise<{ pins: Pin[]; error?: string }> {
  const session = await requireSession();
  const key = process.env.UNIVERSO_MAPTILER_GEOCODING_KEY;
  if (session.demo || !key)
    return { pins: [], error: "La búsqueda de direcciones requiere un proveedor configurado." };
  const parsed = query.safeParse(term);
  if (!parsed.success) return { pins: [], error: "Escribe al menos tres caracteres." };
  const endpoint = new URL(
    `https://api.maptiler.com/geocoding/${encodeURIComponent(parsed.data)}.json`,
  );
  endpoint.search = new URLSearchParams({
    key,
    language: "es",
    limit: "5",
    autocomplete: "false",
  }).toString();
  try {
    const result = await fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!result.ok)
      return { pins: [], error: "La búsqueda de direcciones no está disponible ahora." };
    const { features } = responseFields.parse(await result.json());
    return {
      pins: features.map(({ center, text, place_name }) => ({
        longitude: center[0],
        latitude: center[1],
        name: text,
        address: place_name,
      })),
    };
  } catch {
    return { pins: [], error: "No pudimos consultar el proveedor." };
  }
}

import { z } from "zod";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import type { PlaceStatus, TerritoryKey } from "@/shared/supabase/database";

export const placeStates = {
  unvisited: "Sin visitar",
  pending: "Pendiente",
  visited: "Visitado",
} satisfies Record<PlaceStatus, string>;
export const placeColors = {
  unvisited: "#827b72",
  pending: "#b96f56",
  visited: "#66805c",
} satisfies Record<PlaceStatus, string>;
export const territoryKey = (key: TerritoryKey) => `${key.country_code}:${key.level}:${key.code}`;
export type Territory = TerritoryKey & { name: string };
export type Boundaries = FeatureCollection<Polygon | MultiPolygon, Territory>;
export type Pin = { latitude: number; longitude: number; name?: string; address?: string };

const coordinate = (min: number, max: number) =>
  z
    .union([
      z.literal(""),
      z.string().trim().transform(Number).pipe(z.number().finite().min(min).max(max)),
    ])
    .transform((value) => (value === "" ? null : Number(value.toFixed(6))));
export const mapPlaceFields = z
  .object({
    name: z.string().trim().min(1).max(160),
    latitude: coordinate(-90, 90),
    longitude: coordinate(-180, 180),
    address: z.string().trim().max(240),
    description: z.string().trim().max(1500),
    visited_on: z.union([z.literal(""), z.string().date()]).transform((value) => value || null),
    status: z.enum(["unvisited", "pending", "visited"]),
  })
  .refine(({ latitude, longitude }) => (latitude === null) === (longitude === null), {
    message: "Indica la latitud y la longitud juntas.",
  })
  .refine(({ visited_on, status }) => !visited_on || status === "visited", {
    message: "Marca el lugar como visitado para guardar la fecha.",
  });

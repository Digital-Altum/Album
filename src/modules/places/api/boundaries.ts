import "server-only";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import { z } from "zod";
import { getSession } from "@/modules/auth/api/session";
import type { Boundaries, Territory } from "../lib/map";

const layer = z.object({
  country: z.string().regex(/^[A-Z]{3}$/),
  level: z.enum(["ADM1", "ADM2"]),
});
const metadataSchema = z.object({
  simplifiedGeometryGeoJSON: z.string().url(),
  boundarySource: z.string(),
  boundaryLicense: z.string(),
});
type Source = Feature<
  Polygon | MultiPolygon,
  {
    shapeName?: string;
    shapeISO?: string;
    shapeID?: string;
    source_adm2_pcode?: string;
    ADM2_PCODE?: string;
  }
>;

export async function boundariesResponse(request: Request) {
  const session = await getSession();
  if (!session.user)
    return Response.json({ message: "Inicia sesión para consultar estas capas." }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const parsed = layer.safeParse({ country: params.get("pais"), level: params.get("nivel") });
  if (!parsed.success)
    return Response.json({ message: "Elige un país y un nivel válido." }, { status: 400 });
  const { country, level } = parsed.data;
  try {
    const requested = await fetch(
      `https://www.geoboundaries.org/api/current/gbOpen/${country}/${level}/`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) },
    );
    if (!requested.ok)
      return Response.json(
        { message: "El proveedor no tiene una capa disponible para ese territorio." },
        { status: 404 },
      );
    const found = metadataSchema.parse(await requested.json());
    const source = new URL(found.simplifiedGeometryGeoJSON);
    if (
      source.origin !== "https://www.geoboundaries.org" ||
      !source.pathname.startsWith("/data/snapshots/")
    )
      throw new Error("Fuente de mapas inválida");
    const original = await fetch(source, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
    if (!original.ok) throw new Error("Capa geográfica no disponible");
    const data = (await original.json()) as { features: Source[] };
    const map = new Map<string, Feature<Polygon | MultiPolygon, Territory>>();
    for (const feature of data.features) {
      const { shapeName, shapeISO, shapeID, source_adm2_pcode, ADM2_PCODE } = feature.properties;
      const code = shapeISO || source_adm2_pcode || ADM2_PCODE || shapeID;
      if (!shapeName || !code || !["Polygon", "MultiPolygon"].includes(feature.geometry?.type))
        continue;
      map.set(code, {
        type: "Feature",
        geometry: feature.geometry,
        properties: { country_code: country, level, code, name: shapeName },
      });
    }
    const collection: Boundaries = { type: "FeatureCollection", features: [...map.values()] };
    return Response.json({
      collection,
      attribution: `geoBoundaries · ${found.boundarySource} · ${found.boundaryLicense}`,
    });
  } catch {
    return Response.json(
      { message: "No pudimos abrir esa capa. Inténtalo de nuevo." },
      { status: 502 },
    );
  }
}

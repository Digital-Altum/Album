import type { Library, Memory, Group } from "./types";
import type { PlaceRow } from "@/shared/supabase/database";
const placeId = (name: string) => `muestra-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
const example = [
  [
    "2",
    "Desayuno de domingo",
    "2026-11-15",
    "Casa de los abuelos",
    "La mañana empezó despacio, entre conversaciones y café.",
  ],
  [
    "3",
    "La luz de la tarde en el patio",
    "2024-10-14",
    "Oaxaca",
    "Llegamos justo cuando la lluvia dejaba paso al sol de las cinco.",
  ],
  [
    "4",
    "Sobremesa con velas",
    "2024-12-29",
    "En casa",
    "Una noche de esas que no quieres que terminen.",
  ],
  ["5", "Cabaña en el bosque", "2022-12-29", "Bosque", "Escuchar la lluvia sin mirar el reloj."],
  ["6", "Viaje a Cusco", "2024-10-16", "Cusco", "Entre montañas."],
  ["7", "Aventuras con nuestra mascota", "2026-07-22", "En casa", ""],
  ["8", "Verano 2026", "2026-07-18", "Costa", ""],
  ["9", "Pequeñas alegrías", "2026-12-19", "Lima", ""],
  ["10", "Un día para recordar", "2026-12-21", "Lima", ""],
];
const memories: Memory[] = example
  .map(([id, title, captured_on, location, story], i) => ({
    id,
    user_id: "demo",
    space_id: "demo",
    author_name: "Una persona de Universo",
    title,
    captured_on,
    location,
    place_id: placeId(location),
    story,
    media_type: "photo" as const,
    mime_type: "image/webp",
    storage_path: "",
    size_bytes: 0,
    is_favorite: [0, 2, 5].includes(i),
    created_at: captured_on,
    url: "/demo/image_" + id + ".webp",
  }))
  .sort((a, b) => b.captured_on.localeCompare(a.captured_on));
const groups: Group[] = [
  ["familia", "Nuestra familia", "album", ["2", "4"]],
  ["cusco", "Viaje a Cusco", "album", ["6"]],
  ["navidad", "Navidad en casa", "album", ["4"]],
  ["mascota", "Aventuras con nuestra mascota", "album", ["7"]],
  ["especiales", "Momentos que quiero recordar", "album", ["3", "5"]],
  ["alegrias", "Pequeñas alegrías", "album", ["9", "10"]],
  ["verano", "Verano 2026", "album", ["8"]],
].map(([id, title, kind, ids]) => ({
  id: id as string,
  title: title as string,
  kind: kind as Group["kind"],
  user_id: "demo",
  space_id: "demo",
  description: "",
  is_favorite: id === "familia",
  created_at: "2026-12-29",
  memories: memories.filter((m) => (ids as string[]).includes(m.id)),
  membershipAuthors: {},
}));
export const demoLibrary: Library = { memories, groups, members: [], demo: true };
export const demoPlaces: PlaceRow[] = [...new Set(memories.map((memory) => memory.location))].map(
  (name) => ({
    id: placeId(name),
    user_id: "demo",
    space_id: "demo",
    name,
    is_favorite: name === "Casa de los abuelos",
    latitude: null,
    longitude: null,
    address: "",
    description: "",
    status: "unvisited",
    visited_on: null,
    created_at: "2026-12-29",
  }),
);

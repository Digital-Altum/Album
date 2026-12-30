import { z } from "zod";

export const moods = {
  happy: "Alegre",
  calm: "En calma",
  grateful: "Agradecido",
  nostalgic: "Nostálgico",
  difficult: "Un día difícil",
} as const;
export const entryFields = z.object({
  title: z.string().trim().min(1).max(120),
  story: z.string().trim().min(1).max(10000),
  entry_on: z.string().date(),
  mood: z
    .enum(["happy", "calm", "grateful", "nostalgic", "difficult", "none"])
    .transform((value) => (value === "none" ? null : value)),
  board: z
    .union([z.literal("none"), z.string().uuid()])
    .transform((value) => (value === "none" ? null : value)),
});
export type EntryFields = z.output<typeof entryFields>;
export type JournalResources = {
  memories: { id: string; title: string }[];
  boards: { id: string; title: string }[];
};

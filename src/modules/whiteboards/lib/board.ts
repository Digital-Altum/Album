import { z } from "zod";
import type { WhiteboardItemRow } from "@/shared/supabase/database";

export const BOARD_WIDTH = 1200;
export const BOARD_HEIGHT = 800;
export const backgrounds = {
  paper: "Papel",
  white: "Blanco",
  grid: "Cuadrícula",
  dots: "Puntos",
} as const;
export const boardFields = z.object({
  title: z.string().trim().min(1).max(100),
  background: z.enum(["paper", "white", "grid", "dots"]),
});
export const colorPresets = ["#282622", "#8b4a34", "#b96f56", "#57704f", "#305a80", "#d99d39"];
const coordinate = z.number().finite().min(-20000).max(20000);
const style = z.object({
  x: coordinate,
  y: coordinate,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  opacity: z.number().min(0.1).max(1),
  size: z.number().min(1).max(80),
});
const point = z.tuple([
  coordinate,
  coordinate,
  z.number().min(0).max(1),
  z.number().min(-90).max(90),
  z.number().min(-90).max(90),
]);
const dimensions = { width: coordinate, height: coordinate };
export const bodySchema = z.discriminatedUnion("kind", [
  style.extend({
    kind: z.literal("stroke"),
    points: z.array(point).min(1).max(2200),
    stylus: z.boolean(),
    tool: z.enum(["pencil", "pen", "brush", "highlighter"]),
  }),
  style.extend({ kind: z.literal("rectangle"), ...dimensions }),
  style.extend({ kind: z.literal("ellipse"), ...dimensions }),
  style.extend({ kind: z.literal("line"), ...dimensions }),
  style.extend({ kind: z.literal("text"), text: z.string().trim().min(1).max(500) }),
  style.extend({ kind: z.literal("image"), ...dimensions, memoryId: z.string().uuid() }),
]);
export type BoardBody = z.infer<typeof bodySchema>;
export type BoardPoint = z.infer<typeof point>;
export type BoardItem = Omit<WhiteboardItemRow, "body"> & { body: BoardBody | null };

export function readItem(row: WhiteboardItemRow): BoardItem | null {
  if (!row?.id || typeof row.version !== "number") return null;
  const body = bodySchema.nullable().safeParse(row.body);
  return body.success ? { ...row, body: body.data } : null;
}

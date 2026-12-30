import { browserClient } from "@/shared/supabase/browser";
import type { WhiteboardBackground } from "@/shared/supabase/database";
import { boardFields, bodySchema, readItem, type BoardBody } from "../lib/board";

export async function saveWhiteboard(
  space: string,
  id: string | null,
  title: string,
  background: WhiteboardBackground,
  copy?: string,
) {
  const fields = boardFields.parse({ title, background });
  const { data, error } = await browserClient().rpc("save_whiteboard", {
    p_space: space,
    p_board: id,
    p_title: fields.title,
    p_background: fields.background,
    p_copy: copy ?? null,
  });
  if (error || !data) throw new Error("No pudimos guardar la pizarra.", { cause: error });
  return data;
}

export async function removeWhiteboard(space: string, id: string) {
  const { error } = await browserClient().rpc("archive_whiteboard", {
    p_space: space,
    p_board: id,
  });
  if (error) throw new Error("No pudimos retirar la pizarra.", { cause: error });
}

export async function sendBoardItem(
  space: string,
  board: string,
  change: { id: string; operation: string; version: number; rank: number; body: BoardBody | null },
) {
  const body = bodySchema.nullable().parse(change.body);
  const { data, error } = await browserClient().rpc("edit_whiteboard_item", {
    p_space: space,
    p_board: board,
    p_item: change.id,
    p_op: change.operation,
    p_version: change.version,
    p_rank: change.rank,
    p_body: body,
  });
  if (error) return { item: null, conflict: error.code === "40001" };
  return { item: data?.[0] ? readItem(data[0]) : null, conflict: false };
}

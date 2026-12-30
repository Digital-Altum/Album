import { browserClient } from "@/shared/supabase/browser";
import type { EntryFields } from "../lib/journal";

export async function saveEntry(
  space: string,
  id: string | null,
  fields: EntryFields,
  memories: string[],
) {
  const { data, error } = await browserClient().rpc("save_journal_entry", {
    p_space: space,
    p_entry: id,
    p_title: fields.title,
    p_story: fields.story,
    p_on: fields.entry_on,
    p_mood: fields.mood,
    p_board: fields.board,
    p_memories: memories,
  });
  if (error || !data) throw new Error("No pudimos guardar esta entrada.", { cause: error });
  return data;
}

export async function postComment(space: string, id: string, body: string) {
  const { error } = await browserClient().rpc("add_journal_comment", {
    p_space: space,
    p_entry: id,
    p_body: body,
  });
  if (error) throw new Error("No pudimos guardar el comentario.", { cause: error });
}

export async function deleteJournalItem(
  space: string,
  id: string,
  kind: "journal_entries" | "journal_comments",
) {
  const { data, error } = await browserClient()
    .from(kind)
    .delete()
    .eq("space_id", space)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos quitarlo del diario.", { cause: error });
}

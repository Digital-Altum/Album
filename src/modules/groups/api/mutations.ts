"use client";

import { browserClient } from "@/shared/supabase/browser";
import { z } from "zod";

const groupFields = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000),
});

export async function createGroup(spaceId: string, title: string, description: string) {
  const fields = groupFields.parse({ title, description });
  const { data, error } = await browserClient()
    .from("memory_groups")
    .insert({ ...fields, kind: "album", space_id: spaceId })
    .select("id")
    .single();
  if (error) throw new Error("No pudimos crear la agrupación en este espacio.", { cause: error });
  return data.id;
}

export async function assignMemory(
  spaceId: string,
  groupId: string,
  memoryId: string,
  add: boolean,
) {
  const table = browserClient().from("group_members");
  if (add) {
    const { error } = await table.upsert(
      { group_id: groupId, memory_id: memoryId, space_id: spaceId },
      { onConflict: "group_id,memory_id", ignoreDuplicates: true },
    );
    if (error)
      throw new Error("No pudimos vincular el recuerdo en este espacio.", { cause: error });
    return;
  }
  const { data, error } = await table
    .delete()
    .eq("space_id", spaceId)
    .eq("group_id", groupId)
    .eq("memory_id", memoryId)
    .select("memory_id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos quitar ese vínculo.", { cause: error });
}

export async function editGroup(spaceId: string, id: string, title: string, description: string) {
  const fields = groupFields.parse({ title, description });
  const { error, data } = await browserClient()
    .from("memory_groups")
    .update(fields)
    .eq("space_id", spaceId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos guardar los cambios.", { cause: error });
}

export async function deleteGroup(spaceId: string, id: string) {
  const { error, data } = await browserClient()
    .from("memory_groups")
    .delete()
    .eq("space_id", spaceId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos retirar la agrupación.", { cause: error });
}

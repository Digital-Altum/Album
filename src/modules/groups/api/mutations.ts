"use client";
import { browserClient } from "@/shared/supabase/browser";
import { z } from "zod";
export async function createGroup(title: string, description: string) {
  const values = z
    .object({ title: z.string().trim().min(1).max(100), description: z.string().trim().max(2000) })
    .parse({ title, description });
  const db = browserClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error("Inicia sesión nuevamente.");
  const { data, error } = await db
    .from("memory_groups")
    .insert({ ...values, kind: "album", user_id: user.id })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}
export async function assignMemory(groupId: string, memoryId: string, add: boolean) {
  const db = browserClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error("Inicia sesión nuevamente.");
  const { error } = add
    ? await db
        .from("group_members")
        .upsert(
          { group_id: groupId, memory_id: memoryId, user_id: user.id },
          { onConflict: "group_id,memory_id", ignoreDuplicates: true },
        )
    : await db.from("group_members").delete().eq("group_id", groupId).eq("memory_id", memoryId);
  if (error) throw new Error(error.message);
}
export async function editGroup(id: string, title: string, description: string) {
  const fields = z
    .object({ title: z.string().trim().min(1).max(100), description: z.string().trim().max(2000) })
    .parse({ title, description });
  const { error } = await browserClient().from("memory_groups").update(fields).eq("id", id);
  if (error) throw new Error(error.message);
}
export async function deleteGroup(id: string) {
  const { error } = await browserClient().from("memory_groups").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

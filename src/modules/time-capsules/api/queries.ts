import "server-only";
import { notFound } from "next/navigation";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { readAll } from "@/shared/supabase/read-all";
import { serverClient } from "@/shared/supabase/server";
import type { CapsuleRow } from "@/shared/supabase/database";

export async function getCapsules(space: string) {
  const context = await getSpaceContext(space);
  if (context.demo) return null;
  const db = await serverClient();
  const [items, people] = await Promise.all([
    readAll<CapsuleRow>(
      (a, b) => db.rpc("list_time_capsules", { p_space: space }).range(a, b),
      "No pudimos cargar las cápsulas.",
    ),
    db.rpc("constellation_members", { p_space: space }),
  ]);
  if (people.error)
    throw new Error("No pudimos cargar los destinatarios.", { cause: people.error });
  return { items, people: people.data.filter(({ user_id }) => user_id !== context.userId) };
}

export async function getCapsule(space: string, id: string) {
  const context = await getSpaceContext(space);
  if (context.demo || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await serverClient();
  const [info, message, files, recipients, people] = await Promise.all([
    db.rpc("list_time_capsules", { p_space: space }).eq("id", id).maybeSingle(),
    db
      .from("capsule_messages")
      .select("message")
      .eq("space_id", space)
      .eq("capsule_id", id)
      .maybeSingle(),
    db
      .from("capsule_assets")
      .select("*")
      .eq("space_id", space)
      .eq("capsule_id", id)
      .is("removed_at", null)
      .order("created_at"),
    db
      .from("capsule_recipients")
      .select("user_id,opened_at")
      .eq("space_id", space)
      .eq("capsule_id", id),
    db.rpc("constellation_members", { p_space: space }),
  ]);
  const error = info.error ?? message.error ?? files.error ?? recipients.error ?? people.error;
  if (error) throw new Error("No pudimos abrir la cápsula.", { cause: error });
  if (!info.data) notFound();
  const paths = [
    ...new Set(
      (files.data ?? []).flatMap((file) =>
        file.preview_path ? [file.path, file.preview_path] : [file.path],
      ),
    ),
  ];
  const signed = paths.length
    ? await db.storage.from("capsule-files").createSignedUrls(paths, 300)
    : null;
  const urls = new Map(signed?.data?.map(({ path, signedUrl }) => [path, signedUrl]));
  return {
    capsule: info.data,
    message: message.data?.message ?? null,
    files: (files.data ?? []).map((file) => ({
      ...file,
      url: urls.get(file.preview_path ?? file.path) ?? null,
      original: urls.get(file.path) ?? null,
    })),
    recipients: recipients.data ?? [],
    people: (people.data ?? []).filter(({ user_id }) => user_id !== context.userId),
    author: info.data.user_id === context.userId,
  };
}

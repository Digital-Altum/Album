"use server";

import { cookies } from "next/headers";
import { requireSession } from "@/modules/auth/api/session";
import { serverClient } from "@/shared/supabase/server";
import { getInvitationToken, INVITATION_COOKIE, privateCookie } from "../lib/cookies";
import { constellationFields, invitationEmail, spaceId } from "../lib/validation";
import { z } from "zod";

async function accountClient() {
  const session = await requireSession();
  if (session.demo) throw new Error("Conecta Supabase para usar constelaciones.");
  return serverClient();
}

export async function saveConstellation(id: string | null, form: FormData) {
  const fields = constellationFields.parse(Object.fromEntries(form));
  const db = await accountClient();
  const { data, error } = await db.rpc("save_constellation", {
    p_space: id ? spaceId.parse(id) : null,
    p_name: fields.name,
    p_description: fields.description,
    p_avatar: "stars",
  });
  if (error || !data) throw new Error("No pudimos guardar la constelación.", { cause: error });
  return data;
}

export async function withdrawAccess(id: string, member: string) {
  const db = await accountClient();
  const { error } = await db.rpc("change_constellation_member", {
    p_space: spaceId.parse(id),
    p_member: spaceId.parse(member),
    p_role: "revoke",
  });
  if (error) throw new Error("No pudimos actualizar el permiso.", { cause: error });
}

export async function closeConstellation(id: string, action: "leave" | "archive") {
  const db = await accountClient();
  const operation = z.enum(["leave", "archive"]).parse(action);
  const { error } = await db.rpc(
    operation === "leave" ? "leave_constellation" : "archive_constellation",
    { p_space: spaceId.parse(id) },
  );
  if (error) throw new Error("No pudimos aplicar el cambio a la constelación.", { cause: error });
}

export async function makeInvitationLink(id: string) {
  const db = await accountClient();
  const { data, error } = await db.rpc("create_space_invitation", {
    p_space: spaceId.parse(id),
    p_email: null,
  });
  if (error || !data)
    throw new Error("No pudimos crear la invitación. Revisa los datos y los permisos.", {
      cause: error,
    });
  return data;
}

export async function sendInvitation(id: string, email: string) {
  const db = await accountClient();
  const { data, error } = await db.rpc("send_space_invitation", {
    p_space: spaceId.parse(id),
    p_email: invitationEmail.parse(email),
  });
  if (error?.code === "P0002") return { sent: false } as const;
  if (error || !data) throw new Error("No pudimos enviar la invitación.", { cause: error });
  return { sent: true } as const;
}

export async function revokeInvitation(id: string, invitation: string) {
  const db = await accountClient();
  const { error } = await db.rpc("revoke_space_invitation", {
    p_space: spaceId.parse(id),
    p_invitation: spaceId.parse(invitation),
  });
  if (error) throw new Error("No pudimos revocar la invitación.", { cause: error });
}

export async function captureInvitation(token: string) {
  const value = z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .parse(token);
  (await cookies()).set(INVITATION_COOKIE, value, privateCookie);
}

export async function answerInvitation(id: string, accept: boolean) {
  const token = await getInvitationToken();
  if (!token) throw new Error("Abre el enlace original de la invitación.");
  const db = await accountClient();
  const { data, error } = await db.rpc("answer_space_invitation", {
    p_invitation: spaceId.parse(id),
    p_token: token,
    p_accept: z.boolean().parse(accept),
  });
  if (error?.code === "P0001") return { full: true, id: null } as const;
  if (error)
    throw new Error("La invitación ya no está disponible para esta cuenta.", { cause: error });
  (await cookies()).delete(INVITATION_COOKIE);
  return { full: false, id: data } as const;
}

export async function clearInvitation() {
  (await cookies()).delete(INVITATION_COOKIE);
}

export async function answerIncomingInvitation(id: string, accept: boolean) {
  const db = await accountClient();
  const { data, error } = await db.rpc("answer_incoming_space_invitation", {
    p_invitation: spaceId.parse(id),
    p_accept: z.boolean().parse(accept),
  });
  if (error?.code === "P0001") return { full: true, id: null } as const;
  if (error)
    throw new Error("La invitación ya no está disponible para esta cuenta.", { cause: error });
  return { full: false, id: data } as const;
}

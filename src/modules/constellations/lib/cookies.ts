import "server-only";
import { cookies } from "next/headers";
import { CONSTELLATIONS_PATH } from "./context";

export const INVITATION_COOKIE = "universo_invitacion";
export const INVITATION_PATH = "/invitaciones";
export const privateCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export async function getInvitationToken() {
  const token = (await cookies()).get(INVITATION_COOKIE)?.value;
  return token && /^[0-9a-f]{64}$/.test(token) ? token : undefined;
}

export async function signInDestination() {
  return (await getInvitationToken()) ? INVITATION_PATH : CONSTELLATIONS_PATH;
}

import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseConfig } from "@/shared/supabase/config";
import { serverClient } from "@/shared/supabase/server";
export const getSession = cache(async () => {
  if (!supabaseConfig) return { demo: true as const, user: null };
  const db = await serverClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  return { demo: false as const, user };
});
export async function requireSession() {
  const session = await getSession();
  if (!session.demo && !session.user) redirect("/login");
  return session;
}

import { NextResponse } from "next/server";
import { serverClient } from "@/shared/supabase/server";
import { supabaseConfig } from "@/shared/supabase/config";
import { signInDestination } from "@/modules/constellations/lib/cookies";
export async function GET(request: Request) {
  const url = new URL(request.url),
    code = url.searchParams.get("code");
  if (!supabaseConfig) return NextResponse.redirect(new URL("/", url.origin));
  if (code) {
    const db = await serverClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(await signInDestination(), url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=1", url.origin));
}

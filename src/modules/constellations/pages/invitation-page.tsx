import Link from "next/link";
import { getSession } from "@/modules/auth/api/session";
import { APP_NAME } from "@/shared/lib/brand";
import { serverClient } from "@/shared/supabase/server";
import { InvitationFlow } from "../components/invitation-flow";
import { getInvitationToken } from "../lib/cookies";

export async function InvitationPage() {
  const [session, token] = await Promise.all([getSession(), getInvitationToken()]);
  const db = token && session.user ? await serverClient() : null;
  const result = db && token ? await db.rpc("preview_space_invitation", { p_token: token }) : null;
  if (result?.error)
    throw new Error("No pudimos consultar la invitación.", { cause: result.error });

  return (
    <main className="container-page py-12 md:py-20">
      <Link href="/" className="font-display text-4xl">
        {APP_NAME}
      </Link>
      <div className="mt-12 grid max-w-lg gap-6">
        <h1 className="page-title">Invitación privada</h1>
        <InvitationFlow
          preview={result?.data?.[0] ?? null}
          hasToken={Boolean(token)}
          signedIn={Boolean(session.user)}
          demo={session.demo}
        />
      </div>
    </main>
  );
}

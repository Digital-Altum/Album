import { requireSession } from "@/modules/auth/api/session";
import { AppShell } from "@/shared/components/layout/app-shell";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";
import { serverClient } from "@/shared/supabase/server";
import { InvitationRequests } from "../components/invitation-requests";

export async function InvitationInboxPage() {
  const session = await requireSession();
  const result = session.demo
    ? null
    : await (await serverClient()).rpc("list_incoming_space_invitations");
  if (result?.error) throw new Error("No pudimos cargar las solicitudes.", { cause: result.error });

  return (
    <AppShell demo={session.demo}>
      <div className="grid gap-6">
        <PageHeading title="Solicitudes" description="Invitaciones a otras constelaciones." />
        {result?.data?.length ? (
          <InvitationRequests invitations={result.data} />
        ) : (
          <EmptyState
            title="No tienes solicitudes pendientes"
            description="Aquí podrás responder cuando alguien te invite con el correo de tu cuenta."
          />
        )}
      </div>
    </AppShell>
  );
}

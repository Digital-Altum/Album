"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { SpaceInvitation } from "@/shared/supabase/database";
import { makeInvitationLink, revokeInvitation, sendInvitation } from "../api/actions";
import { invitationEmail } from "../lib/validation";
import { ConfirmSpaceAction } from "./confirm-space-action";

export function InvitationsPanel({
  spaceId,
  invitations,
  full,
}: {
  spaceId: string;
  invitations: SpaceInvitation[];
  full: boolean;
}) {
  const router = useRouter();
  const [generated, setGenerated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = invitations.filter((invitation) => invitation.state === "pending");

  async function generateLink() {
    if (busy || full) return;
    setBusy(true);
    setMessage("");
    setGenerated(null);
    try {
      const token = await makeInvitationLink(spaceId);
      setGenerated(`${window.location.origin}/invitaciones#${token}`);
      router.refresh();
    } catch {
      setMessage("No pudimos generar el enlace. Comprueba las plazas disponibles.");
    } finally {
      setBusy(false);
    }
  }

  async function inviteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || full) return;
    const form = event.currentTarget;
    const result = invitationEmail.safeParse(new FormData(form).get("email"));
    if (!result.success) {
      setMessage("Indica un correo válido.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { sent } = await sendInvitation(spaceId, result.data);
      if (!sent) {
        setMessage("No encontramos una cuenta con ese correo. Puedes compartir un enlace privado.");
        return;
      }
      form.reset();
      setMessage("Invitación enviada. La persona podrá responder desde Solicitudes en Universo.");
      router.refresh();
    } catch {
      setMessage("No pudimos enviar la invitación. Comprueba el correo y las plazas disponibles.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="invitar" className="section-rule grid scroll-mt-36 gap-5">
      <h2 className="section-title">Invitar a alguien</h2>
      {full ? (
        <p className="muted">La constelación ya tiene cinco personas.</p>
      ) : (
        <form className="grid max-w-lg gap-4" onSubmit={inviteAccount}>
          <div className="field">
            <Label htmlFor="invite-email">Correo de la persona</Label>
            <Input id="invite-email" name="email" type="email" maxLength={254} autoComplete="off" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              Enviar invitación
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void generateLink()}
            >
              Generar enlace
            </Button>
          </div>
        </form>
      )}
      {generated && (
        <div className="grid max-w-lg gap-2 rounded-lg border bg-secondary p-4">
          <Label htmlFor="invite-link">Enlace de invitación</Label>
          <Input
            id="invite-link"
            value={generated}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(generated);
                  setMessage("Enlace copiado.");
                } catch {
                  setMessage("Selecciona el enlace para copiarlo.");
                }
              }}
            >
              Copiar enlace
            </Button>
          </div>
        </div>
      )}
      {message && <Alert role="status">{message}</Alert>}
      {pending.length > 0 && (
        <div className="grid gap-2">
          <h3 className="font-medium">Invitaciones pendientes</h3>
          <ul className="divide-y rounded-lg border">
            {pending.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <span className="min-w-0 text-sm wrap-anywhere">
                  {invitation.email ?? "Enlace privado"}
                </span>
                <ConfirmSpaceAction
                  label="Anular invitación"
                  description="Ya no se podrá aceptar esta invitación."
                  onConfirm={async () => {
                    await revokeInvitation(spaceId, invitation.id);
                    setGenerated(null);
                    router.refresh();
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

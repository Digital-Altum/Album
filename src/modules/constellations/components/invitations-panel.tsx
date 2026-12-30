"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { SpaceInvitation } from "@/shared/supabase/database";
import { makeInvitation, revokeInvitation } from "../api/actions";
import { invitationEmail } from "../lib/validation";
import { ConfirmSpaceAction } from "./confirm-space-action";

export function InvitationsPanel({
  spaceId,
  name,
  invitations,
  full,
}: {
  spaceId: string;
  name: string;
  invitations: SpaceInvitation[];
  full: boolean;
}) {
  const router = useRouter();
  const [generated, setGenerated] = useState<{ link: string; email: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = invitations.filter((invitation) => invitation.state === "pending");

  async function generate(email: string | null) {
    if (busy || full) return;
    setBusy(true);
    setMessage("");
    setGenerated(null);
    try {
      const token = await makeInvitation(spaceId, email);
      setGenerated({ link: `${window.location.origin}/invitaciones#${token}`, email });
      router.refresh();
    } catch {
      setMessage(
        "No pudimos preparar la invitación. Comprueba el correo y las plazas disponibles.",
      );
    } finally {
      setBusy(false);
    }
  }

  function prepareEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = invitationEmail.safeParse(new FormData(event.currentTarget).get("email"));
    if (!result.success) {
      setMessage("Indica un correo válido.");
      return;
    }
    void generate(result.data);
  }

  const mail = generated?.email
    ? `mailto:${generated.email.split("@").map(encodeURIComponent).join("@")}?subject=${encodeURIComponent(`Invitación a ${name}`)}&body=${encodeURIComponent(`Te invito a ${name} en Universo. Abre este enlace para entrar con tu cuenta:\n\n${generated.link}`)}`
    : null;

  return (
    <section id="invitar" className="section-rule grid scroll-mt-36 gap-5">
      <h2 className="section-title">Invitar a alguien</h2>
      {full ? (
        <p className="muted">La constelación ya tiene cinco personas.</p>
      ) : (
        <form className="grid max-w-lg gap-4" onSubmit={prepareEmail}>
          <div className="field">
            <Label htmlFor="invite-email">Correo de la persona</Label>
            <Input id="invite-email" name="email" type="email" maxLength={254} autoComplete="off" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              Preparar correo
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void generate(null)}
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
            value={generated.link}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
          {mail && (
            <p className="muted text-sm">
              Abre tu aplicación de correo para revisar y enviar el mensaje.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {mail && (
              <Button asChild>
                <a href={mail}>Abrir correo</a>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(generated.link);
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
          <h3 className="font-medium">Enlaces pendientes</h3>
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
                  label="Anular enlace"
                  description="Este enlace dejará de permitir que alguien entre a la constelación."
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

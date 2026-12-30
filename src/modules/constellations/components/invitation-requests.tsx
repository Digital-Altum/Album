"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import type { InvitationPreview } from "@/shared/supabase/database";
import { answerIncomingInvitation } from "../api/actions";
import { constellationPath } from "../lib/context";

export function InvitationRequests({ invitations }: { invitations: InvitationPreview[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [dismissed, setDismissed] = useState<string[]>([]);
  const remaining = invitations.filter(({ id }) => !dismissed.includes(id));

  async function respond(id: string, accept: boolean) {
    setPending(id);
    setFeedback("");
    try {
      const result = await answerIncomingInvitation(id, accept);
      if (result.full) {
        setFeedback(
          "La constelación ya tiene cinco personas. Podrás volver a intentar si se libera un cupo.",
        );
      } else if (result.id) {
        router.replace(constellationPath(result.id));
        return;
      } else {
        setDismissed((previous) => [...previous, id]);
        setFeedback("Invitación rechazada.");
      }
    } catch {
      setFeedback(
        "La invitación ya no está disponible. Actualiza la bandeja para volver a consultar.",
      );
    }
    setPending(null);
  }

  return (
    <div className="grid max-w-2xl gap-4">
      {feedback && <Alert role="status">{feedback}</Alert>}
      {remaining.length ? (
        <ul className="divide-y rounded-xl border">
          {remaining.map((invitation) => (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
            >
              <div className="min-w-0">
                <h2 className="section-title wrap-anywhere">{invitation.space_name}</h2>
                <p className="text-sm muted">{invitation.inviter_name} te invita a unirte.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={pending !== null}
                  onClick={() => void respond(invitation.id, true)}
                >
                  Aceptar
                </Button>
                <Button
                  variant="outline"
                  disabled={pending !== null}
                  onClick={() => void respond(invitation.id, false)}
                >
                  Rechazar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No tienes solicitudes pendientes.</p>
      )}
    </div>
  );
}

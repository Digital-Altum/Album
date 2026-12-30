"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { browserClient } from "@/shared/supabase/browser";
import type { InvitationPreview } from "@/shared/supabase/database";
import { answerInvitation, captureInvitation, clearInvitation } from "../api/actions";
import { CONSTELLATIONS_PATH, constellationPath } from "../lib/context";

export function InvitationFlow({
  preview,
  hasToken,
  signedIn,
  demo,
}: {
  preview: InvitationPreview | null;
  hasToken: boolean;
  signedIn: boolean;
  demo: boolean;
}) {
  const attempted = useRef(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;
    const token = window.location.hash.slice(1);
    if (!token || demo) {
      setReady(true);
      return;
    }
    void captureInvitation(token).then(
      () => window.location.replace("/invitaciones"),
      () => {
        setMessage("El enlace de invitación no es válido.");
        setReady(true);
      },
    );
  }, [demo]);

  async function resolve(accept: boolean) {
    if (!preview) return;
    setBusy(true);
    setMessage("");
    try {
      const answer = await answerInvitation(preview.id, accept);
      if (answer.full) {
        setMessage(
          "La constelación ya tiene cinco personas. El enlace seguirá disponible si se libera un lugar.",
        );
        setBusy(false);
        return;
      }
      window.location.replace(answer.id ? constellationPath(answer.id) : CONSTELLATIONS_PATH);
    } catch {
      setMessage("La invitación ya no está disponible para esta cuenta.");
      setBusy(false);
    }
  }

  if (!ready)
    return (
      <p className="muted" role="status">
        Abriendo invitación…
      </p>
    );
  if (demo) return <p className="muted">Conecta Supabase para abrir las invitaciones.</p>;

  return (
    <div className="grid gap-4">
      {message && <Alert>{message}</Alert>}
      {preview && (
        <>
          <h2 className="section-title">{preview.space_name}</h2>
          <p className="muted">{preview.inviter_name} te invita a esta constelación.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void resolve(true)}>
              Aceptar invitación
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void resolve(false)}
            >
              Rechazar
            </Button>
          </div>
        </>
      )}
      {!preview && hasToken && !signedIn && (
        <>
          <p className="muted">
            Inicia sesión o crea tu propia cuenta para conocer los detalles de la invitación.
          </p>
          <Button asChild className="justify-self-start">
            <Link href="/login">Entrar o crear cuenta</Link>
          </Button>
        </>
      )}
      {!preview && hasToken && signedIn && (
        <>
          <p className="muted">Este enlace pudo haberse usado, anulado o enviado a otro correo.</p>
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const { error } = await browserClient().auth.signOut();
              if (!error) window.location.replace("/login");
              else {
                setMessage("No pudimos cerrar la sesión.");
                setBusy(false);
              }
            }}
          >
            Entrar con otra cuenta
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="justify-self-start"
            disabled={busy}
            onClick={async () => {
              try {
                await clearInvitation();
                window.location.replace(CONSTELLATIONS_PATH);
              } catch {
                setMessage("No pudimos retirar la invitación de este navegador.");
              }
            }}
          >
            Retirar invitación de este navegador
          </Button>
        </>
      )}
      {!hasToken && (
        <p className="muted">Abre el enlace privado que te enviaron para revisar la invitación.</p>
      )}
    </div>
  );
}

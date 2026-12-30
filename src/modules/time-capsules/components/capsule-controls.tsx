"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, MailOpen } from "lucide-react";
import { constellationPath } from "@/modules/constellations/lib/context";
import { ConfirmSpaceAction } from "@/modules/constellations/components/confirm-space-action";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import type { CapsuleAssetRow, CapsuleRow } from "@/shared/supabase/database";
import { capsuleAction, removeCapsuleFile } from "../api/mutations";

export function CapsuleControls({ capsule, author }: { capsule: CapsuleRow; author: boolean }) {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function change(
    action: "seal_time_capsule" | "open_time_capsule" | "archive_capsule_draft",
  ) {
    setNotice("");
    setBusy(true);
    try {
      await capsuleAction(action, capsule.space_id, capsule.id);
      if (action === "archive_capsule_draft")
        router.replace(`${constellationPath(capsule.space_id)}/capsulas`);
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No pudimos cambiar la cápsula.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-3">
      {capsule.state === "draft" && author && (
        <div className="flex flex-wrap gap-2">
          <ConfirmSpaceAction
            label="Sellar cápsula"
            description="Una vez sellada, la fecha, el mensaje, los archivos y los destinatarios quedan fijados. Solo tú puedes leer el contenido antes de la apertura."
            onConfirm={() => change("seal_time_capsule")}
          />
          <ConfirmSpaceAction
            label="Eliminar borrador"
            description="El borrador dejará de aparecer en la constelación."
            onConfirm={() => change("archive_capsule_draft")}
          />
        </div>
      )}
      {capsule.state === "sealed" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="inline-flex items-center gap-2 text-sm muted">
            <LockKeyhole className="size-4" /> La cápsula está sellada.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
            Consultar disponibilidad
          </Button>
        </div>
      )}
      {capsule.state === "available" && (
        <Button
          type="button"
          disabled={busy}
          className="justify-self-start"
          onClick={() => void change("open_time_capsule")}
        >
          <MailOpen />
          {busy ? "Abriendo…" : "Abrir cápsula"}
        </Button>
      )}
      {notice && <Alert role="alert">{notice}</Alert>}
    </div>
  );
}

export function CapsuleAssetRemove({ file }: { file: CapsuleAssetRow }) {
  const router = useRouter();
  return (
    <ConfirmSpaceAction
      label="Quitar archivo"
      description="El archivo dejará de incluirse en la cápsula."
      onConfirm={async () => {
        await removeCapsuleFile(file.space_id, file.capsule_id, file);
        router.refresh();
      }}
    />
  );
}

"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import type { SpaceRow } from "@/shared/supabase/database";
import { saveConstellation } from "../api/actions";
import { constellationFields } from "../lib/validation";
import { prepareCover, saveCover } from "../api/covers";
import { constellationPath } from "../lib/context";

export function ConstellationForm({
  existing,
  coverUrl,
}: {
  existing?: SpaceRow;
  coverUrl?: string;
}) {
  const savedId = useRef(existing?.id ?? null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    if (!constellationFields.safeParse(Object.fromEntries(data)).success) {
      setMessage("Revisa el nombre y la descripción de la constelación.");
      return;
    }
    const file = data.get("cover");
    data.delete("cover");
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const cover = file instanceof File && file.size ? await prepareCover(file) : null;
      savedId.current = await saveConstellation(savedId.current, data);
      if (cover || data.has("removeCover")) await saveCover(savedId.current, cover);
      const path = constellationPath(savedId.current);
      window.location.replace(existing ? `${path}/configuracion` : path);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos guardar la constelación.");
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="grid max-w-lg gap-4" onSubmit={submit}>
      <div className="field">
        <Label htmlFor="constellation-name">Nombre</Label>
        <Input
          id="constellation-name"
          name="name"
          defaultValue={existing?.name}
          maxLength={80}
          placeholder="Nuestro universo"
          required
        />
      </div>
      <div className="field">
        <Label htmlFor="constellation-description">Descripción</Label>
        <Textarea
          id="constellation-description"
          name="description"
          defaultValue={existing?.description}
          maxLength={500}
        />
      </div>
      <div className="field">
        <Label htmlFor="constellation-cover">Foto de portada</Label>
        {coverUrl && (
          <img
            src={coverUrl}
            alt="Portada actual"
            referrerPolicy="no-referrer"
            className="h-28 w-40 rounded-lg object-cover"
          />
        )}
        <Input
          id="constellation-cover"
          name="cover"
          type="file"
          accept="image/jpeg,image/png,image/webp,.heic,.heif"
          aria-describedby="constellation-cover-formats"
        />
        <p id="constellation-cover-formats" className="muted text-xs">
          JPG, PNG, WebP o HEIC. Hasta 5 MB al guardar.
        </p>
        {existing?.cover_path && (
          <Label className="flex items-center gap-2">
            <input type="checkbox" name="removeCover" /> Quitar la foto actual
          </Label>
        )}
      </div>
      {message && (
        <Alert>
          {message}
          {!existing && savedId.current && (
            <>
              {" "}
              La constelación se guardó. Puedes volver a intentar la foto o{" "}
              <Link className="text-link" href={constellationPath(savedId.current)}>
                abrirla
              </Link>
              .
            </>
          )}
        </Alert>
      )}
      <Button type="submit" className="justify-self-start" disabled={busy}>
        {busy ? "Guardando…" : existing ? "Guardar cambios" : "Crear constelación"}
      </Button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { constellationPath } from "@/modules/constellations/lib/context";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import type { CapsuleRow, ConstellationMember } from "@/shared/supabase/database";
import { saveCapsule, uploadCapsuleFile } from "../api/mutations";
import { capsuleFields, localDateTime } from "../lib/capsule";

export function CapsuleForm({
  capsule,
  initialMessage,
  recipients = [],
  people,
  fileCount = 0,
}: {
  capsule?: CapsuleRow;
  initialMessage?: string;
  recipients?: string[];
  people: ConstellationMember[];
  fileCount?: number;
}) {
  const { active } = useSpace();
  const next = useRouter();
  const uid = useId();
  const saved = useRef(capsule?.id ?? null);
  const uploaded = useRef(new Set<string>());
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(recipients);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const base = `${constellationPath(active.id)}/capsulas`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = capsuleFields.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      setMessage("Escribe un título, un mensaje y una fecha de apertura válida.");
      return;
    }
    const files = form
      .getAll("files")
      .filter((item): item is File => item instanceof File && item.size > 0);
    const key = (file: File) => `${file.name}:${file.size}:${file.lastModified}`;
    const remaining = [...new Map(files.map((file) => [key(file), file])).entries()].filter(
      ([id]) => !uploaded.current.has(id),
    );
    if (fileCount + uploaded.current.size + remaining.length > 12) {
      setMessage("Puedes guardar hasta 12 archivos en la cápsula.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const id = await saveCapsule(active.id, saved.current, parsed.data, checked);
      saved.current = id;
      for (let index = 0; index < remaining.length; index++) {
        const [fingerprint, file] = remaining[index];
        setMessage(`Subiendo archivo ${index + 1} de ${remaining.length}…`);
        await uploadCapsuleFile(active.id, id, file);
        uploaded.current.add(fingerprint);
      }
      uploaded.current.clear();
      setOpen(false);
      if (capsule) next.refresh();
      else next.push(`${base}/${id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos guardar la cápsula.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          setChecked(recipients);
          setMessage("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={capsule ? "outline" : "default"}>
          {!capsule && <Plus />}
          {capsule ? "Editar borrador" : "Crear cápsula"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{capsule ? "Editar borrador" : "Crear cápsula"}</DialogTitle>
          <DialogDescription>
            Escribe el mensaje, elige quién podrá abrirlo y cuándo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="field">
            <Label htmlFor={`${uid}-title`}>Título</Label>
            <Input
              id={`${uid}-title`}
              name="title"
              required
              maxLength={120}
              defaultValue={capsule?.title}
            />
          </div>
          <div className="field">
            <Label htmlFor={`${uid}-message`}>Mensaje</Label>
            <Textarea
              id={`${uid}-message`}
              name="message"
              required
              maxLength={10000}
              defaultValue={initialMessage}
            />
          </div>
          <div className="field">
            <Label htmlFor={`${uid}-opens`}>Fecha y hora de apertura (hora del dispositivo)</Label>
            <Input
              id={`${uid}-opens`}
              name="opens"
              type="datetime-local"
              required
              defaultValue={capsule ? localDateTime(capsule.opens_at) : ""}
            />
          </div>
          <fieldset className="grid gap-2" disabled={busy}>
            <legend className="mb-2 font-medium">Destinatarios</legend>
            {people.length ? (
              people.map(({ user_id, display_name }) => (
                <Label key={user_id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked.includes(user_id)}
                    onChange={(event) => {
                      const value = event.currentTarget.checked;
                      setChecked((ids) =>
                        value ? [...ids, user_id] : ids.filter((id) => id !== user_id),
                      );
                    }}
                  />
                  {display_name}
                </Label>
              ))
            ) : (
              <p className="muted text-sm">Puedes guardar la cápsula para ti.</p>
            )}
          </fieldset>
          <div className="field">
            <Label htmlFor={`${uid}-files`}>Fotos, videos, audios o dibujos</Label>
            <Input
              id={`${uid}-files`}
              name="files"
              type="file"
              multiple
              accept="image/*,video/*,audio/*,.heic,.heif"
            />
            <p className="muted text-xs">
              Hasta 12 archivos de 50 MB. Puedes adjuntar un dibujo exportado como PNG.
            </p>
          </div>
          {message && (
            <Alert role={busy ? "status" : "alert"}>
              {message}
              {!capsule && !busy && saved.current && (
                <>
                  {" "}
                  <Link className="text-link" href={`${base}/${saved.current}`}>
                    Abrir borrador
                  </Link>
                </>
              )}
            </Alert>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando…" : "Guardar borrador"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

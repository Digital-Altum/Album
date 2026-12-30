"use client";

import { useId, useState, type FormEvent } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type { WhiteboardRow } from "@/shared/supabase/database";
import { saveWhiteboard } from "../api/mutations";
import { backgrounds, boardFields } from "../lib/board";

export function WhiteboardForm({ board, copy }: { board?: WhiteboardRow; copy?: WhiteboardRow }) {
  const { active } = useSpace();
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const label = board ? "Editar pizarra" : copy ? "Duplicar" : "Crear pizarra";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = boardFields.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!fields.success) {
      setMessage("Escribe un título para la pizarra.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const id = await saveWhiteboard(
        active.id,
        board?.id ?? null,
        fields.data.title,
        fields.data.background,
        copy?.id,
      );
      setOpen(false);
      if (board) router.refresh();
      else router.push(`${constellationPath(active.id)}/pizarras/${id}`);
    } catch {
      setMessage("No pudimos guardar la pizarra.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(visible) => {
        if (!busy) {
          setOpen(visible);
          setMessage("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={board || copy ? "outline" : "default"}>
          {!board && !copy && <Plus />}
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Elige un nombre y un fondo para el lienzo.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <div className="field">
            <Label htmlFor={`${uid}-title`}>Nombre</Label>
            <Input
              id={`${uid}-title`}
              name="title"
              required
              maxLength={100}
              defaultValue={board?.title ?? (copy ? `${copy.title.slice(0, 90)} (copia)` : "")}
            />
          </div>
          <div className="field">
            <Label htmlFor={`${uid}-paper`}>Fondo</Label>
            <Select
              name="background"
              defaultValue={board?.background ?? copy?.background ?? "paper"}
            >
              <SelectTrigger id={`${uid}-paper`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(backgrounds).map(([value, name]) => (
                  <SelectItem key={value} value={value}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {message && <Alert>{message}</Alert>}
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando…" : "Guardar pizarra"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPinPlus } from "lucide-react";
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
import { createPlace } from "../api/mutations";

export function CreatePlaceDialog({ demo }: { demo: boolean }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await createPlace(String(new FormData(event.currentTarget).get("name") ?? ""));
      setOpen(false);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos guardar el lugar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        setOpen(value);
        setMessage("");
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <MapPinPlus /> Crear lugar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Crear lugar</DialogTitle>
          <DialogDescription>Guarda un lugar para asociarlo a tus recuerdos.</DialogDescription>
        </DialogHeader>
        {demo ? (
          <Alert>Configura Supabase para guardar tus lugares.</Alert>
        ) : (
          <form className="grid gap-4" onSubmit={submit}>
            <div className="field">
              <Label htmlFor={id}>Nombre del lugar</Label>
              <Input id={id} name="name" maxLength={160} required disabled={busy} />
            </div>
            {message && <Alert>{message}</Alert>}
            <Button type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Guardar lugar"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

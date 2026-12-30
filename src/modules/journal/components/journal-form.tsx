"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { constellationPath } from "@/modules/constellations/lib/context";
import { localDay } from "@/modules/memories/lib/dates";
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
import { Textarea } from "@/shared/components/ui/textarea";
import type { JournalEntryRow } from "@/shared/supabase/database";
import { saveEntry } from "../api/mutations";
import { entryFields, moods, type JournalResources } from "../lib/journal";

export function JournalForm({
  resources,
  entry,
  memoryIds = [],
}: {
  resources: JournalResources;
  entry?: JournalEntryRow;
  memoryIds?: string[];
}) {
  const { active } = useSpace();
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(memoryIds);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = entryFields.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!fields.success || selected.length > 30) {
      setMessage("Revisa el título, la fecha y el relato. Puedes vincular hasta 30 recuerdos.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const id = await saveEntry(active.id, entry?.id ?? null, fields.data, selected);
      setOpen(false);
      if (entry) router.refresh();
      else router.push(`${constellationPath(active.id)}/diario/${id}`);
    } catch {
      setMessage("No pudimos guardar la entrada.");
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
          setSelected(memoryIds);
          setMessage("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={entry ? "outline" : "default"}>
          {!entry && <Plus />}
          {entry ? "Editar entrada" : "Escribir entrada"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{entry ? "Editar entrada" : "Escribir en el diario"}</DialogTitle>
          <DialogDescription>Guarda un relato en esta constelación.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="field">
            <Label htmlFor={`${uid}-title`}>Título</Label>
            <Input
              id={`${uid}-title`}
              name="title"
              required
              maxLength={120}
              defaultValue={entry?.title}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field">
              <Label htmlFor={`${uid}-date`}>Fecha</Label>
              <Input
                id={`${uid}-date`}
                name="entry_on"
                type="date"
                required
                defaultValue={entry?.entry_on ?? localDay()}
              />
            </div>
            <div className="field">
              <Label htmlFor={`${uid}-mood`}>Estado de ánimo</Label>
              <Select name="mood" defaultValue={entry?.mood ?? "none"}>
                <SelectTrigger id={`${uid}-mood`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin indicar</SelectItem>
                  {Object.entries(moods).map(([key, value]) => (
                    <SelectItem key={key} value={key}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="field">
            <Label htmlFor={`${uid}-story`}>Relato</Label>
            <Textarea
              id={`${uid}-story`}
              name="story"
              required
              maxLength={10000}
              className="min-h-40"
              defaultValue={entry?.story}
            />
          </div>
          <div className="field">
            <Label htmlFor={`${uid}-board`}>Pizarra o nota manuscrita</Label>
            <Select
              name="board"
              defaultValue={
                resources.boards.some(({ id }) => id === entry?.board_id)
                  ? (entry?.board_id ?? "none")
                  : "none"
              }
            >
              <SelectTrigger id={`${uid}-board`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin pizarra</SelectItem>
                {resources.boards.map(({ id, title }) => (
                  <SelectItem key={id} value={id}>
                    {title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {resources.memories.length > 0 && (
            <details className="rounded-lg border p-3">
              <summary className="cursor-pointer">Recuerdos vinculados ({selected.length})</summary>
              <div className="mt-3 grid max-h-40 gap-2 overflow-y-auto">
                {resources.memories.map(({ id, title }) => (
                  <Label key={id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selected.includes(id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setSelected((ids) =>
                          checked ? [...ids, id] : ids.filter((value) => value !== id),
                        );
                      }}
                    />
                    {title}
                  </Label>
                ))}
              </div>
            </details>
          )}
          {message && <Alert>{message}</Alert>}
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando…" : "Guardar entrada"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

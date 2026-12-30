"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Trash2, MapPin, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Alert } from "@/shared/components/ui/alert";
import { Media } from "@/shared/components/media";
import { formatDate } from "../lib/dates";
import type { Memory, Group } from "../lib/types";
import { updateMemory, removeMemory } from "../api/mutations";
import { assignMemory } from "@/modules/groups/api/mutations";
import { FavoriteButton } from "@/modules/favorites/components/favorite-button";
import { PlaceField } from "@/modules/places/components/place-field";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { canContribute, canManageContribution } from "@/modules/constellations/lib/context";
import { MemoryTransfer } from "./memory-transfer";
export function MemoryViewer({
  memories,
  index = 0,
  groups = [],
  demo,
  children,
}: {
  memories: Memory[];
  index?: number;
  groups?: Group[];
  demo: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const space = useSpace();
  const [open, setOpen] = useState(false),
    [current, setCurrent] = useState(index),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const memory = memories[current];
  if (!memory) return null;
  const canEdit = canManageContribution(space, memory.user_id);
  function move(delta: number) {
    setCurrent((current + delta + memories.length) % memories.length);
    setEditing(false);
    setMessage("");
    setConfirmDelete(false);
  }
  async function act(work: () => Promise<unknown>, after?: () => void) {
    setBusy(true);
    setMessage("");
    try {
      await work();
      after?.();
      router.refresh();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          setOpen(v);
          if (v) {
            setCurrent(index);
            setEditing(false);
            setMessage("");
            setConfirmDelete(false);
          }
        }
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-6xl p-0 sm:p-0">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="relative flex min-h-48 items-center justify-center bg-[#282622] p-3 sm:min-h-64">
            <Media memory={memory} viewer />
            {memories.length > 1 && (
              <>
                <Button
                  aria-label="Anterior"
                  variant="secondary"
                  size="icon"
                  disabled={busy}
                  className="absolute left-3 top-1/2 -translate-y-1/2"
                  onClick={() => move(-1)}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  aria-label="Siguiente"
                  variant="secondary"
                  size="icon"
                  disabled={busy}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  onClick={() => move(1)}
                >
                  <ChevronRight />
                </Button>
              </>
            )}
          </div>
          <div className="grid content-start gap-4 p-6 pt-12">
            <DialogTitle>{memory.title}</DialogTitle>
            <DialogDescription>
              {formatDate(memory.captured_on)} {memory.location && "· " + memory.location}
            </DialogDescription>
            {!demo && <p className="text-sm muted">Compartido por {memory.author_name}</p>}
            {memory.location && (
              <p className="flex items-center gap-2 text-sm muted">
                <MapPin size={15} />
                {memory.location}
              </p>
            )}
            {editing && canEdit ? (
              <form
                key={memory.id}
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  void act(
                    () =>
                      updateMemory(memory.space_id, memory.id, {
                        title: String(fd.get("title")),
                        story: String(fd.get("story")),
                        captured_on: String(fd.get("date")),
                        location: String(fd.get("location")),
                      }),
                    () => setEditing(false),
                  );
                }}
              >
                <Label>
                  Título
                  <Input name="title" defaultValue={memory.title} maxLength={160} required />
                </Label>
                <Label>
                  Fecha
                  <Input name="date" type="date" defaultValue={memory.captured_on} required />
                </Label>
                <PlaceField value={memory.location} disabled={busy} />
                <Label>
                  Historia
                  <Textarea name="story" defaultValue={memory.story} maxLength={5000} />
                </Label>
                <Button disabled={busy}>Guardar cambios</Button>
                <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                  Cancelar
                </Button>
              </form>
            ) : (
              <p className="whitespace-pre-wrap leading-7 muted">
                {memory.story || "Este recuerdo aún no tiene una historia."}
              </p>
            )}
            {!demo && (
              <>
                <div className="flex flex-wrap gap-2">
                  <FavoriteButton
                    key={memory.id}
                    kind="memory"
                    id={memory.id}
                    title={memory.title}
                    favorite={memory.is_favorite}
                    demo={demo}
                    showLabel
                  />
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setEditing(true)}
                    >
                      Editar
                    </Button>
                  )}
                </div>
                {canContribute(space) && groups.length > 0 && (
                  <div className="grid gap-2 border-t pt-4">
                    <Label>Álbumes</Label>
                    {groups.map((g) => {
                      const linkAuthor = g.membershipAuthors[memory.id];
                      const has = Boolean(linkAuthor);
                      return (
                        <Button
                          key={g.id}
                          size="sm"
                          variant={has ? "secondary" : "outline"}
                          className="justify-start"
                          disabled={
                            busy || (!!linkAuthor && !canManageContribution(space, linkAuthor))
                          }
                          onClick={() =>
                            void act(() => assignMemory(memory.space_id, g.id, memory.id, !has))
                          }
                        >
                          {has && <Check />}
                          {g.title}
                        </Button>
                      );
                    })}
                  </div>
                )}
                <MemoryTransfer
                  key={`transfer-${memory.id}`}
                  memory={memory}
                  onMove={() => setOpen(false)}
                />
                {canEdit &&
                  (confirmDelete ? (
                    <Alert>
                      <p>¿Retirar este recuerdo y sus vínculos de este espacio?</p>
                      <div className="mt-2 flex gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void act(
                              () => removeMemory(memory),
                              () => setOpen(false),
                            )
                          }
                        >
                          Eliminar
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                          Cancelar
                        </Button>
                      </div>
                    </Alert>
                  ) : (
                    <Button
                      variant="ghost"
                      className="justify-start text-destructive"
                      size="sm"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 />
                      Eliminar recuerdo
                    </Button>
                  ))}
              </>
            )}
            {message && <Alert>{message}</Alert>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

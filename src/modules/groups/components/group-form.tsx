"use client";
import { useRouter } from "next/navigation";
import { useState, useId } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Label } from "@/shared/components/ui/label";
import { Alert } from "@/shared/components/ui/alert";
import { createGroup, editGroup, deleteGroup } from "../api/mutations";
import type { Group } from "@/modules/memories/lib/types";
import { useSpace } from "@/modules/constellations/components/space-provider";
import {
  canContribute,
  canManageContribution,
  constellationPath,
} from "@/modules/constellations/lib/context";
export function GroupForm({ demo, existing }: { demo: boolean; existing?: Group }) {
  const router = useRouter(),
    uid = useId();
  const space = useSpace();
  const route = `${constellationPath(space.active.id)}/albumes`;
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      if (existing) {
        await editGroup(
          space.active.id,
          existing.id,
          String(data.get("title")),
          String(data.get("description")),
        );
        setOpen(false);
        router.refresh();
      } else {
        const id = await createGroup(
          space.active.id,
          String(data.get("title")),
          String(data.get("description")),
        );
        setOpen(false);
        router.push(`${route}/${id}`);
        router.refresh();
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (existing ? !canManageContribution(space, existing.user_id) : !canContribute(space))
    return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          setOpen(v);
          setConfirm(false);
          setMessage("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={existing ? "outline" : "default"}>
          {!existing && <Plus />}
          {existing ? "Editar álbum" : "Crear álbum"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{existing ? "Editar álbum" : "Crear álbum"}</DialogTitle>
          <DialogDescription>
            {existing
              ? "Actualiza los detalles de tus recuerdos agrupados."
              : "Un espacio para guardar momentos que tienen algo en común."}
          </DialogDescription>
        </DialogHeader>
        {demo ? (
          <Alert>Configura Supabase para crear y editar álbumes.</Alert>
        ) : (
          <form className="grid gap-4" onSubmit={submit}>
            <div className="field">
              <Label htmlFor={uid + "t"}>Nombre</Label>
              <Input
                id={uid + "t"}
                name="title"
                required
                maxLength={100}
                defaultValue={existing?.title}
              />
            </div>
            <div className="field">
              <Label htmlFor={uid + "d"}>Descripción</Label>
              <Textarea
                id={uid + "d"}
                name="description"
                maxLength={2000}
                defaultValue={existing?.description}
              />
            </div>
            {message && <Alert>{message}</Alert>}
            <Button disabled={busy}>{busy ? "Guardando…" : "Guardar"}</Button>
            {existing &&
              (confirm ? (
                <Alert>
                  Se eliminará la agrupación, no los recuerdos.
                  <Button
                    className="mt-3"
                    type="button"
                    variant="destructive"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await deleteGroup(space.active.id, existing.id);
                        setOpen(false);
                        router.push(route);
                        router.refresh();
                      } catch (e) {
                        setMessage((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Confirmar eliminación
                  </Button>
                </Alert>
              ) : (
                <Button
                  variant="ghost"
                  type="button"
                  className="text-destructive"
                  onClick={() => setConfirm(true)}
                >
                  Eliminar álbum
                </Button>
              ))}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

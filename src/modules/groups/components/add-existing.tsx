"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { Alert } from "@/shared/components/ui/alert";
import { Media } from "@/shared/components/media";
import type { Group, Memory } from "@/modules/memories/lib/types";
import { assignMemory } from "../api/mutations";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { canContribute, canManageContribution } from "@/modules/constellations/lib/context";
export function AddExisting({
  group,
  memories,
  demo,
}: {
  group: Group;
  memories: Memory[];
  demo: boolean;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const space = useSpace();
  if (!canContribute(space)) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Añadir existentes</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Organizar recuerdos</DialogTitle>
        <DialogDescription>
          Selecciona o quita recuerdos de esta agrupación. Los originales permanecen en tu línea del
          tiempo.
        </DialogDescription>
        {demo ? (
          <Alert>Disponible al conectar Supabase.</Alert>
        ) : (
          <div className="grid gap-2">
            {message && <Alert>{message}</Alert>}
            {memories.length === 0 && <p className="muted">Primero añade un recuerdo.</p>}
            {memories.map((m) => {
              const linkAuthor = group.membershipAuthors[m.id];
              const has = Boolean(linkAuthor);
              const canChange = !linkAuthor || canManageContribution(space, linkAuthor);
              return (
                <button
                  key={m.id}
                  disabled={busy || !canChange}
                  onClick={async () => {
                    setBusy(true);
                    setMessage("");
                    try {
                      await assignMemory(space.active.id, group.id, m.id, !has);
                      router.refresh();
                    } catch (e) {
                      setMessage((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex items-center gap-3 rounded-lg border p-2 text-left"
                >
                  <div className="size-14 shrink-0 overflow-hidden rounded">
                    <Media memory={m} />
                  </div>
                  <span className="flex-1">{m.title}</span>
                  <span className="text-sm text-primary">
                    {!canChange ? "Vinculado" : has ? "Quitar" : "Añadir"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

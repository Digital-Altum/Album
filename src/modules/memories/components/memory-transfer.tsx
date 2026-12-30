"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { canContribute } from "@/modules/constellations/lib/context";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { transferMemory } from "../api/mutations";
import type { Memory } from "../lib/types";

export function MemoryTransfer({ memory, onMove }: { memory: Memory; onMove: () => void }) {
  const space = useSpace();
  const router = useRouter();
  const id = useId();
  const [destination, setDestination] = useState("");
  const [operation, setOperation] = useState("copy");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const destinations = space.spaces.filter(
    (target) => target.id !== memory.space_id && target.role !== "viewer",
  );
  if (
    space.demo ||
    memory.user_id !== space.userId ||
    !canContribute(space) ||
    !destinations.length
  )
    return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = destinations.find((candidate) => candidate.id === destination);
    if (!target) return;
    setBusy(true);
    setMessage("");
    const move = operation === "move";
    try {
      await transferMemory(memory, target.id, move);
      if (move) onMove();
      else setMessage(`Copia guardada en ${target.name}.`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos aplicar el cambio.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="space-y-3 border-t pt-3">
      <summary className="cursor-pointer text-sm font-medium">
        Copiar o trasladar a otro espacio
      </summary>
      <form className="grid gap-3" onSubmit={submit}>
        <div className="field">
          <Label htmlFor={`${id}-destino`}>Espacio de destino</Label>
          <Select value={destination} onValueChange={setDestination} disabled={busy}>
            <SelectTrigger id={`${id}-destino`}>
              <SelectValue placeholder="Elige un espacio" />
            </SelectTrigger>
            <SelectContent>
              {destinations.map((target) => (
                <SelectItem key={target.id} value={target.id}>
                  {target.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="field">
          <Label htmlFor={`${id}-operacion`}>Acción</Label>
          <Select value={operation} onValueChange={setOperation} disabled={busy}>
            <SelectTrigger id={`${id}-operacion`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="copy">Copiar recuerdo</SelectItem>
              <SelectItem value="move">Trasladar recuerdo</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="muted text-xs">
          {operation === "move"
            ? "El recuerdo dejará de aparecer en esta constelación. Quita antes sus vínculos con álbumes."
            : "La copia usará el mismo archivo y aparecerá en el destino sin los vínculos de este espacio."}
        </p>
        <Button type="submit" size="sm" disabled={busy || !destination}>
          {busy ? "Guardando…" : operation === "move" ? "Confirmar traslado" : "Confirmar copia"}
        </Button>
        {message && <Alert>{message}</Alert>}
      </form>
    </details>
  );
}

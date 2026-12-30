"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import type { PlaceRow } from "@/shared/supabase/database";
import { saveMapPlace } from "../api/mutations";
import { mapPlaceFields, placeStates, type Pin } from "../lib/map";

export function MapPlaceEditor({
  place,
  pin,
  close,
}: {
  place?: PlaceRow;
  pin?: Pin;
  close: () => void;
}) {
  const { active } = useSpace();
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parse = mapPlaceFields.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parse.success) {
      setMessage(
        parse.error.issues.find((issue) => issue.code === "custom")?.message ??
          "Revisa el nombre y las coordenadas del lugar.",
      );
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await saveMapPlace(active.id, place?.id ?? null, parse.data);
      close();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos guardar el lugar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(visible) => {
        if (!visible && !busy) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{place ? "Editar lugar" : "Guardar lugar"}</DialogTitle>
          <DialogDescription>Completa las coordenadas y el estado de este lugar.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="field">
            <Label htmlFor={`${id}-name`}>Nombre</Label>
            <Input
              id={`${id}-name`}
              name="name"
              required
              maxLength={160}
              readOnly={Boolean(place)}
              defaultValue={place?.name ?? pin?.name}
            />
          </div>
          <div className="field">
            <Label htmlFor={`${id}-address`}>Dirección</Label>
            <Input
              id={`${id}-address`}
              name="address"
              maxLength={240}
              defaultValue={pin?.address ?? place?.address}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="field">
              <Label htmlFor={`${id}-lat`}>Latitud</Label>
              <Input
                id={`${id}-lat`}
                name="latitude"
                type="number"
                step="any"
                min={-90}
                max={90}
                defaultValue={pin?.latitude ?? place?.latitude ?? ""}
              />
            </div>
            <div className="field">
              <Label htmlFor={`${id}-lng`}>Longitud</Label>
              <Input
                id={`${id}-lng`}
                name="longitude"
                type="number"
                step="any"
                min={-180}
                max={180}
                defaultValue={pin?.longitude ?? place?.longitude ?? ""}
              />
            </div>
          </div>
          <div className="field">
            <Label htmlFor={`${id}-status`}>Estado</Label>
            <Select name="status" defaultValue={place?.status ?? "pending"}>
              <SelectTrigger id={`${id}-status`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(placeStates).map(([code, label]) => (
                  <SelectItem key={code} value={code}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="field">
            <Label htmlFor={`${id}-date`}>Fecha de visita</Label>
            <Input
              id={`${id}-date`}
              name="visited_on"
              type="date"
              defaultValue={place?.visited_on ?? ""}
            />
          </div>
          <div className="field">
            <Label htmlFor={`${id}-description`}>Descripción</Label>
            <Textarea
              id={`${id}-description`}
              name="description"
              maxLength={1500}
              defaultValue={place?.description}
            />
          </div>
          {message && <Alert role="alert">{message}</Alert>}
          <Button disabled={busy} type="submit">
            {busy ? "Guardando…" : "Guardar lugar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

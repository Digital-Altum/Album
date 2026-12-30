"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useSpace } from "@/modules/constellations/components/space-provider";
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
import { savePlan } from "../api/mutations";
import {
  categories,
  planFields,
  priorityLabels,
  statusLabels,
  type Plan,
  type PlanResources,
} from "../lib/plan";

function PlanChoice({
  name,
  label,
  initial,
  options,
  empty,
}: {
  name: string;
  label: string;
  initial?: string | null;
  options: Array<[string, string]>;
  empty?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <Label htmlFor={id}>{label}</Label>
      <Select name={name} defaultValue={initial ?? "none"}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {empty && <SelectItem value="none">{empty}</SelectItem>}
          {options.map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Field({ name, title, children }: { name: string; title: string; children: ReactNode }) {
  return (
    <div className="field">
      <Label htmlFor={name}>{title}</Label>
      {children}
    </div>
  );
}

export function PlanForm({ resources, plan }: { resources: PlanResources; plan?: Plan }) {
  const { active } = useSpace();
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>(plan?.memoryIds ?? []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    for (const name of ["place_id", "cover_memory_id", "album_id"])
      if (form[name] === "none") form[name] = "";
    const input = planFields.safeParse(form);
    if (!input.success) {
      setMessage(
        input.error.issues.find((issue) =>
          ["visited_on", "currency"].includes(String(issue.path[0])),
        )?.message ?? "Revisa el nombre, la categoría, el presupuesto y el enlace del plan.",
      );
      return;
    }
    if (selected.length > 100) {
      setMessage("Selecciona hasta 100 recuerdos.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await savePlan(active.id, plan?.id ?? null, input.data, selected, form.new_album === "on");
      setOpen(false);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos guardar el plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(visible) => {
        if (busy) return;
        if (visible) {
          setMessage("");
          setQuery("");
          setSelected(plan?.memoryIds ?? []);
        }
        setOpen(visible);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={plan ? "outline" : "default"}>
          {!plan && <Plus />}
          {plan ? "Editar plan" : "Crear plan"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{plan ? "Editar plan" : "Crear plan"}</DialogTitle>
          <DialogDescription>
            Guárdalo en esta constelación y enlázalo con los recuerdos que quieras.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field name={`${uid}-title`} title="Nombre">
            <Input
              id={`${uid}-title`}
              name="title"
              maxLength={120}
              required
              defaultValue={plan?.title}
            />
          </Field>
          <Field name={`${uid}-description`} title="Descripción">
            <Textarea
              id={`${uid}-description`}
              name="description"
              maxLength={2000}
              defaultValue={plan?.description}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name={`${uid}-category`} title="Categoría">
              <Input
                id={`${uid}-category`}
                name="category"
                list={`${uid}-categories`}
                maxLength={40}
                required
                defaultValue={plan?.category || "Otros"}
              />
            </Field>
            <datalist id={`${uid}-categories`}>
              {[...new Set([...categories, ...(plan ? [plan.category] : [])])].map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
            <PlanChoice
              name="place_id"
              label="Lugar"
              initial={plan?.place_id}
              options={resources.places.map(({ id, name }) => [id, name])}
              empty="Sin lugar"
            />
            <Field name={`${uid}-budget`} title="Presupuesto">
              <Input
                id={`${uid}-budget`}
                name="budget"
                type="number"
                step="0.01"
                min="0"
                max="9999999999.99"
                defaultValue={plan?.budget ?? ""}
              />
            </Field>
            <Field name={`${uid}-currency`} title="Moneda">
              <Input
                id={`${uid}-currency`}
                name="currency"
                maxLength={3}
                placeholder="PEN"
                defaultValue={plan?.currency ?? ""}
              />
            </Field>
            <Field name={`${uid}-target`} title="Fecha tentativa">
              <Input
                id={`${uid}-target`}
                type="date"
                name="target_on"
                defaultValue={plan?.target_on ?? ""}
              />
            </Field>
            <PlanChoice
              name="priority"
              label="Prioridad"
              initial={plan?.priority ?? "normal"}
              options={Object.entries(priorityLabels)}
            />
            <PlanChoice
              name="status"
              label="Estado"
              initial={plan?.status ?? "pending"}
              options={Object.entries(statusLabels)}
            />
            <Field name={`${uid}-visit`} title="Fecha de visita">
              <Input
                id={`${uid}-visit`}
                type="date"
                name="visited_on"
                defaultValue={plan?.visited_on ?? ""}
              />
            </Field>
          </div>
          <Field name={`${uid}-url`} title="Enlace">
            <Input
              id={`${uid}-url`}
              name="reference_url"
              type="url"
              maxLength={2048}
              defaultValue={plan?.reference_url ?? ""}
            />
          </Field>
          <Field name={`${uid}-notes`} title="Notas">
            <Textarea
              id={`${uid}-notes`}
              name="notes"
              maxLength={2000}
              defaultValue={plan?.notes}
            />
          </Field>
          <PlanChoice
            name="cover_memory_id"
            label="Foto de portada"
            initial={plan?.cover_memory_id}
            options={resources.memories
              .filter(({ media_type }) => media_type === "photo")
              .map(({ id, title }) => [id, title])}
            empty="Sin foto"
          />
          <PlanChoice
            name="album_id"
            label="Álbum vinculado"
            initial={plan?.album_id}
            options={resources.albums.map(({ id, title }) => [id, title])}
            empty="Sin álbum"
          />
          <Label className="flex items-center gap-2">
            <input type="checkbox" name="new_album" /> Crear un álbum con los recuerdos
            seleccionados si aún no hay uno vinculado
          </Label>
          <details className="grid rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Vincular recuerdos ({selected.length})
            </summary>
            <Input
              className="my-3"
              aria-label="Buscar recuerdos para el plan"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="grid max-h-48 gap-2 overflow-y-auto">
              {resources.memories
                .filter(({ title }) => title.toLowerCase().includes(query.trim().toLowerCase()))
                .map((memory) => (
                  <Label key={memory.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selected.includes(memory.id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setSelected((previous) =>
                          checked
                            ? [...previous, memory.id]
                            : previous.filter((id) => id !== memory.id),
                        );
                      }}
                    />
                    {memory.title}
                  </Label>
                ))}
            </div>
          </details>
          {message && <Alert role="alert">{message}</Alert>}
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando…" : "Guardar plan"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

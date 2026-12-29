"use client";
import { useState, useId } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, UploadCloud } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/shared/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Alert } from "@/shared/components/ui/alert";
import { uploadMemory } from "../api/mutations";
import { memorySchema } from "../lib/validation";
import { ACCEPTED_TYPES, validateFile } from "../lib/media";
import { localDay } from "../lib/dates";
import { PlaceField } from "@/modules/places/components/place-field";
type Option = { id: string; title: string };
export function UploadDialog({
  demo,
  groups = [],
  groupId,
  variant = "default",
}: {
  demo: boolean;
  groups?: Option[];
  groupId?: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter(),
    uid = useId();
  const [open, setOpen] = useState(false),
    [files, setFiles] = useState<File[]>([]),
    [group, setGroup] = useState(groupId ?? "none"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [progress, setProgress] = useState("");
  function selectFiles(next: File[]) {
    try {
      next.forEach(validateFile);
      setFiles(next);
      setMessage("");
    } catch (error) {
      setFiles([]);
      setMessage((error as Error).message);
    }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length) {
      setMessage("Selecciona al menos una foto o video.");
      return;
    }
    const data = new FormData(event.currentTarget);
    const info = {
      title: String(data.get("title") ?? ""),
      story: String(data.get("story") ?? ""),
      location: String(data.get("location") ?? ""),
      captured_on: String(data.get("date") ?? ""),
    };
    setBusy(true);
    setMessage("");
    let completed = 0;
    const warnings: string[] = [];
    try {
      const entries = files.map((file, i) =>
        memorySchema.parse({
          ...info,
          title: info.title
            ? files.length === 1
              ? info.title
              : `${info.title} · ${i + 1}`
            : file.name.replace(/\.[^.]+$/, "").slice(0, 160),
        }),
      );
      for (let i = 0; i < files.length; i++) {
        setProgress(`Guardando ${i + 1} de ${files.length}…`);
        const result = await uploadMemory(
          files[i],
          entries[i],
          group === "none" ? undefined : group,
        );
        completed++;
        if (result.warning) warnings.push(result.warning);
      }
      setFiles([]);
      if (warnings.length) setMessage(warnings.join(" "));
      else setOpen(false);
    } catch (error) {
      setFiles((current) => current.slice(completed));
      setMessage(`${completed ? completed + " guardados. " : ""}${(error as Error).message}`);
    } finally {
      setBusy(false);
      setProgress("");
      router.refresh();
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          if (value) setMessage("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={variant} aria-label="Añadir recuerdos">
          <ImagePlus />
          <span>Añadir recuerdos</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Añadir recuerdos</DialogTitle>
          <DialogDescription>
            Conserva fotografías, videos y las historias detrás de ellos.
          </DialogDescription>
        </DialogHeader>
        {demo ? (
          <Alert>
            Estás explorando una vista de muestra. Configura Supabase para subir tus propios
            recuerdos.
          </Alert>
        ) : (
          <form className="grid gap-4" onSubmit={submit}>
            <label
              className="flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-secondary/50 p-4 text-center wrap-anywhere sm:p-6"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!busy) selectFiles(Array.from(e.dataTransfer.files));
              }}
            >
              <UploadCloud className="size-7 text-primary" />
              <span>Arrastra o selecciona fotos y videos</span>
              <small className="muted">
                JPG, PNG, WebP, GIF, HEIC, HEIF, MP4, WebM, MOV · Hasta 50 MB por archivo
              </small>
              <Input
                className="sr-only"
                aria-label="Seleccionar archivos"
                type="file"
                multiple
                accept={[...ACCEPTED_TYPES, ".heic", ".heif"].join(",")}
                disabled={busy}
                onChange={(e) => selectFiles(Array.from(e.target.files ?? []))}
              />
              {files.length > 0 && (
                <span className="text-primary">
                  {files.length} seleccionado(s): {files.map((f) => f.name).join(", ")}
                </span>
              )}
            </label>
            <div className="field">
              <Label htmlFor={uid + "t"}>Título (opcional)</Label>
              <Input
                id={uid + "t"}
                name="title"
                maxLength={140}
                placeholder="Un momento especial"
                disabled={busy}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field">
                <Label htmlFor={uid + "d"}>Fecha del recuerdo</Label>
                <Input
                  id={uid + "d"}
                  name="date"
                  type="date"
                  required
                  defaultValue={localDay()}
                  disabled={busy}
                />
              </div>
              <PlaceField disabled={busy} />
            </div>
            <div className="field">
              <Label>Álbum</Label>
              <Select value={group} onValueChange={setGroup} disabled={busy}>
                <SelectTrigger aria-label="Álbum">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin álbum</SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="field">
              <Label htmlFor={uid + "s"}>Historia</Label>
              <Textarea
                id={uid + "s"}
                name="story"
                maxLength={5000}
                placeholder="¿Qué quieres recordar de este momento?"
                disabled={busy}
              />
            </div>
            {message && <Alert>{message}</Alert>}
            <Button type="submit" disabled={busy || !files.length}>
              {busy ? progress || "Guardando…" : "Guardar recuerdos"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

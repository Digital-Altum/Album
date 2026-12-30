"use client";
import { useEffect, useState, type FormEvent } from "react";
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
import { Input } from "@/shared/components/ui/input";
import { browserClient } from "@/shared/supabase/browser";
import type { Group } from "@/modules/memories/lib/types";
import { assignMemory } from "../api/mutations";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { canContribute, canManageContribution } from "@/modules/constellations/lib/context";
export function AddExisting({ group, demo }: { group: Group; demo: boolean }) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const space = useSpace();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);
  const [memories, setMemories] = useState<{ id: string; title: string }[]>([]);
  const pageSize = 20;
  const id = space.active.id;

  useEffect(() => {
    if (!open || demo) return;
    let cancelled = false;
    setLoading(true);
    setMessage("");
    const rows = browserClient().from("memories").select("id,title").eq("space_id", id);
    if (query) rows.ilike("title", `%${query.replace(/[\\%_*]/g, "\\$&")}%`);
    void rows
      .order("captured_on", { ascending: false })
      .order("id")
      .range(page * pageSize, (page + 1) * pageSize)
      .then(({ data, error }) => {
        if (cancelled) return;
        setMemories(data?.slice(0, pageSize) ?? []);
        setMore((data?.length ?? 0) > pageSize);
        if (error) setMessage("No pudimos cargar los recuerdos.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [demo, id, open, page, query]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setQuery(String(new FormData(event.currentTarget).get("q") ?? "").trim());
  }

  if (!canContribute(space)) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Añadir existentes</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>Organizar recuerdos</DialogTitle>
        <DialogDescription>
          Selecciona o quita recuerdos de este álbum. Los originales permanecen en Recuerdos.
        </DialogDescription>
        {demo ? (
          <Alert>Disponible al conectar Supabase.</Alert>
        ) : (
          <div className="grid gap-2">
            <form onSubmit={search} className="flex gap-2">
              <Input
                type="search"
                name="q"
                maxLength={140}
                defaultValue={query}
                aria-label="Buscar recuerdos"
                placeholder="Buscar recuerdos…"
              />
              <Button type="submit" variant="outline">
                Buscar
              </Button>
            </form>
            {message && <Alert>{message}</Alert>}
            {loading && (
              <p className="muted" role="status">
                Cargando recuerdos…
              </p>
            )}
            {!loading && memories.length === 0 && !message && (
              <p className="muted">No hay recuerdos en esta página.</p>
            )}
            {!loading &&
              memories.map((m) => {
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
                    <span className="flex-1">{m.title}</span>
                    <span className="text-sm text-primary">
                      {!canChange ? "Vinculado" : has ? "Quitar" : "Añadir"}
                    </span>
                  </button>
                );
              })}
            {!loading && (page > 0 || more) && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Anterior
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || !more}
                  onClick={() => setPage(page + 1)}
                >
                  Siguiente
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

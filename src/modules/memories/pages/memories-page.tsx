import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { constellationPath } from "@/modules/constellations/lib/context";
import { PageHeading } from "@/shared/components/page-heading";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { getMemoryGallery } from "../api/gallery";
import { MemoryGrid } from "../components/memory-grid";
import { UploadDialog } from "../components/upload-dialog";

export async function MemoriesPage({
  id,
  filters,
}: {
  id: string;
  filters: { q?: string; pagina?: string; recuerdo?: string };
}) {
  const base = `${constellationPath(id)}/recuerdos`;
  const query = typeof filters.q === "string" ? filters.q.trim().slice(0, 140) : "";
  const item = z.string().uuid().safeParse(filters.recuerdo);
  const parsedPage = Number(filters.pagina);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0 && parsedPage <= 100000 ? parsedPage : 1;
  const { memories, groups, demo, hasNext } = await getMemoryGallery(id, {
    page,
    query,
    memoryId: item.data,
  });

  function pageHref(destination: number) {
    const params = new URLSearchParams({ pagina: String(destination) });
    if (query) params.set("q", query);
    if (item.success) params.set("recuerdo", item.data);
    return `${base}?${params}`;
  }

  return (
    <div className="grid gap-6">
      <PageHeading title="Recuerdos" action={<UploadDialog demo={demo} groups={groups} />} />
      <Form action={base} className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          name="q"
          key={query}
          defaultValue={query}
          maxLength={140}
          className="w-full sm:max-w-xs"
          aria-label="Buscar recuerdos por título"
          placeholder="Buscar por título…"
        />
        <Button type="submit" variant="outline">
          Buscar
        </Button>
        {(query || item.success) && (
          <Button variant="ghost" asChild>
            <Link href={base}>Ver todos</Link>
          </Button>
        )}
      </Form>
      <MemoryGrid memories={memories} groups={groups} demo={demo} layout="masonry" />
      {(page > 1 || hasNext) && (
        <nav aria-label="Páginas de recuerdos" className="flex flex-wrap items-center gap-3">
          {page > 1 && (
            <Button asChild variant="outline">
              <Link href={pageHref(page - 1)}>Anterior</Link>
            </Button>
          )}
          <span className="text-sm muted">Página {page}</span>
          {hasNext && (
            <Button asChild variant="outline">
              <Link href={pageHref(page + 1)}>Siguiente</Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}

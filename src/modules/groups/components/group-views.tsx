"use client";
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/shared/components/ui/tabs";
import { Button } from "@/shared/components/ui/button";
import { Media } from "@/shared/components/media";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { formatDate } from "@/modules/memories/lib/dates";
import type { Group } from "@/modules/memories/lib/types";
export function GroupViews({
  group,
  groups,
  demo,
}: {
  group: Group;
  groups: Group[];
  demo: boolean;
}) {
  const [page, setPage] = useState(0);
  const pair = group.memories.slice(page * 2, page * 2 + 2);
  return (
    <Tabs defaultValue="gallery" className="grid gap-6">
      <TabsList className="w-fit">
        <TabsTrigger value="gallery">Galería</TabsTrigger>
        <TabsTrigger value="story">Historia</TabsTrigger>
        <TabsTrigger value="book">Fotolibro</TabsTrigger>
      </TabsList>
      <TabsContent value="gallery">
        <MemoryGrid memories={group.memories} groups={groups} demo={demo} />
      </TabsContent>
      <TabsContent value="story">
        <div className="grid gap-10">
          {group.memories.map((m) => (
            <article key={m.id} className="grid items-center gap-6 border-b pb-8 md:grid-cols-2">
              <div className="photo-frame aspect-[4/3]">
                <Media memory={m} viewer />
              </div>
              <div>
                <p className="text-xs muted">{formatDate(m.captured_on)}</p>
                <h3 className="my-3 font-display text-4xl">{m.title}</h3>
                <p className="whitespace-pre-wrap leading-7 muted">
                  {m.story || "Un momento guardado."}
                </p>
              </div>
            </article>
          ))}
          {!group.memories.length && <p className="muted">Todavía no hay historias.</p>}
        </div>
      </TabsContent>
      <TabsContent value="book">
        <div className="grid gap-5 rounded-xl border bg-secondary p-4 md:p-8">
          <div className="grid gap-px bg-border md:grid-cols-2">
            {pair.map((m) => (
              <figure key={m.id} className="grid gap-4 bg-background p-5">
                <div className="aspect-[4/5] overflow-hidden">
                  <Media memory={m} viewer />
                </div>
                <figcaption>
                  <h3 className="font-display text-3xl">{m.title}</h3>
                  <p className="text-xs muted">{formatDate(m.captured_on)}</p>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="flex items-center justify-center gap-4">
            <Button variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <span className="text-xs muted">
              {group.memories.length ? page + 1 : 0} / {Math.ceil(group.memories.length / 2)}
            </span>
            <Button
              variant="outline"
              disabled={(page + 1) * 2 >= group.memories.length}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </Button>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
}

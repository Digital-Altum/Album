"use client";
import { useState } from "react";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { monthLabel } from "@/modules/memories/lib/dates";
import type { Group, Memory } from "@/modules/memories/lib/types";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { EmptyState } from "@/shared/components/empty-state";
import { filterMemories } from "../lib/filters";
export function TimelineGallery({
  memories,
  groups,
  demo,
  initialQuery = "",
}: {
  memories: Memory[];
  groups: Group[];
  demo: boolean;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery),
    [year, setYear] = useState("all"),
    [type, setType] = useState("all"),
    [view, setView] = useState("timeline");
  const years = Array.from(new Set(memories.map((m) => m.captured_on.slice(0, 4))))
    .sort()
    .reverse();
  const filtered = filterMemories(memories, {
    q: query,
    year: year === "all" ? undefined : year,
    type: type === "all" ? undefined : type,
  });
  const months = new Map<string, Memory[]>();
  for (const m of filtered) {
    const key = m.captured_on.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), m]);
  }
  return (
    <div className="grid gap-9">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          aria-label="Buscar recuerdos"
          className="max-w-64"
          placeholder="Busca por título, fecha o lugar"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Select value={year} onValueChange={setYear}>
          <SelectTrigger className="w-32" aria-label="Año">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los años</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-32" aria-label="Tipo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todo</SelectItem>
            <SelectItem value="photo">Fotografías</SelectItem>
            <SelectItem value="video">Videos</SelectItem>
          </SelectContent>
        </Select>
        <Tabs value={view} onValueChange={setView}>
          <TabsList>
            <TabsTrigger value="timeline">Cronología</TabsTrigger>
            <TabsTrigger value="gallery">Galería</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          title="Sin recuerdos"
          description="Prueba con otros filtros o añade nuevos momentos."
        />
      ) : view === "gallery" ? (
        <MemoryGrid memories={filtered} groups={groups} demo={demo} layout="masonry" />
      ) : (
        <div className="grid gap-10">
          {Array.from(months.entries()).map(([month, items]) => (
            <section key={month} className="grid gap-5 border-b pb-8">
              <h2 className="font-display text-4xl">{monthLabel(month)}</h2>
              <MemoryGrid memories={items} groups={groups} demo={demo} layout="masonry" />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

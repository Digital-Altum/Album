import type { Memory } from "@/modules/memories/lib/types";
export function filterMemories(
  memories: Memory[],
  filters: { q?: string; year?: string; type?: string; month?: string },
) {
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const q = normalize(filters.q?.trim() ?? "");
  return memories.filter(
    (m) =>
      (!q || normalize([m.title, m.location, m.story, m.captured_on].join(" ")).includes(q)) &&
      (!filters.year || m.captured_on.startsWith(filters.year + "-")) &&
      (!filters.month || m.captured_on.slice(5, 7) === filters.month) &&
      (!filters.type || m.media_type === filters.type),
  );
}

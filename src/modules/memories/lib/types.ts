import type { MemoryRow, GroupRow, MemberRow } from "@/shared/supabase/database";
export type Memory = MemoryRow & { url: string | null };
export type Group = GroupRow & {
  memories: Memory[];
  membershipAuthors: Record<string, string>;
  memoryCount?: number;
};
export type Library = { memories: Memory[]; groups: Group[]; members: MemberRow[]; demo: boolean };

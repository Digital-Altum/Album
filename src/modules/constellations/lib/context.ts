import type { SpaceRow } from "@/shared/supabase/database";

export type SpaceContext = {
  active: SpaceRow;
  spaces: SpaceRow[];
  userId: string | null;
  demo: boolean;
};

export function canContribute(context: SpaceContext) {
  return context.active.role !== "viewer";
}

export function canManageContribution(context: SpaceContext, author: string) {
  return context.active.role === "owner" || (canContribute(context) && author === context.userId);
}

export const CONSTELLATIONS_PATH = "/constelaciones";
export const constellationPath = (id: string) => `${CONSTELLATIONS_PATH}/${id}`;

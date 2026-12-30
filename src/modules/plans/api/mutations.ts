import { browserClient } from "@/shared/supabase/browser";
import type { PlanFields } from "@/shared/supabase/database";

export async function savePlan(
  spaceId: string,
  id: string | null,
  fields: PlanFields,
  memoryIds: string[],
  createAlbum: boolean,
) {
  const { error } = await browserClient().rpc("save_constellation_plan", {
    p_space: spaceId,
    p_plan: id,
    p_fields: fields,
    p_memories: memoryIds,
    p_create_album: createAlbum,
  });
  if (error)
    throw new Error("No pudimos guardar el plan. Revisa los datos y los recuerdos seleccionados.", {
      cause: error,
    });
}

export async function deletePlan(spaceId: string, id: string) {
  const { error, data } = await browserClient()
    .from("plans")
    .delete()
    .eq("space_id", spaceId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("No pudimos eliminar el plan.", { cause: error });
}

export async function acceptDraw(
  spaceId: string,
  id: string,
  option: { planId: string | null; title: string },
  people: string[],
) {
  const { error } = await browserClient().rpc("accept_plan_draw", {
    p_space: spaceId,
    p_draw: id,
    p_plan: option.planId,
    p_temporary: option.planId ? null : option.title,
    p_people: people,
  });
  if (error)
    throw new Error(
      "No pudimos guardar el resultado. Revisa que el plan siga pendiente y que las personas tengan acceso.",
      { cause: error },
    );
}

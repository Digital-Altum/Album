"use client";

import { useRouter } from "next/navigation";
import type { ConstellationMember } from "@/shared/supabase/database";
import { closeConstellation, withdrawAccess } from "../api/actions";
import { CONSTELLATIONS_PATH } from "../lib/context";
import { ConfirmSpaceAction } from "./confirm-space-action";
import { useSpace } from "./space-provider";

export function MembersPanel({ members }: { members: ConstellationMember[] }) {
  const router = useRouter();
  const { active, userId } = useSpace();
  const owner = active.role === "owner";
  return (
    <section className="section-rule grid gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="section-title">Personas con acceso</h2>
        <p className="muted text-sm">{members.length} de 5</p>
      </div>
      <ul className="divide-y rounded-lg border">
        {members.map((person) => (
          <li
            key={person.user_id}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <p className="min-w-0 font-medium wrap-anywhere">
              {person.display_name}
              {person.user_id === userId && " (tú)"}
            </p>
            {owner && person.role !== "owner" && (
              <ConfirmSpaceAction
                label="Quitar acceso"
                description={`${person.display_name} dejará de tener acceso. Sus aportaciones permanecerán en la constelación.`}
                onConfirm={async () => {
                  await withdrawAccess(active.id, person.user_id);
                  router.refresh();
                }}
              />
            )}
          </li>
        ))}
      </ul>
      <div>
        <ConfirmSpaceAction
          label={owner ? "Eliminar constelación" : "Salir de la constelación"}
          description={
            owner
              ? "La constelación y su biblioteca dejarán de estar disponibles para todas las personas. Los archivos se conservan para recuperación."
              : "Perderás el acceso a esta biblioteca. Tus aportaciones permanecerán con tu nombre."
          }
          onConfirm={async () => {
            await closeConstellation(active.id, owner ? "archive" : "leave");
            window.location.replace(CONSTELLATIONS_PATH);
          }}
        />
      </div>
    </section>
  );
}

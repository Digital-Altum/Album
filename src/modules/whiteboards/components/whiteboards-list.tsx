"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfirmSpaceAction } from "@/modules/constellations/components/confirm-space-action";
import { useSpace } from "@/modules/constellations/components/space-provider";
import {
  canContribute,
  canManageContribution,
  constellationPath,
} from "@/modules/constellations/lib/context";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";
import type { WhiteboardRow } from "@/shared/supabase/database";
import { removeWhiteboard } from "../api/mutations";
import { BOARD_HEIGHT, BOARD_WIDTH, type BoardItem } from "../lib/board";
import { BoardPaper, BoardShape } from "./board-art";
import { WhiteboardForm } from "./whiteboard-form";

export function WhiteboardsList({
  boards,
  items,
}: {
  boards: WhiteboardRow[];
  items: BoardItem[];
}) {
  const space = useSpace();
  const router = useRouter();
  const path = `${constellationPath(space.active.id)}/pizarras`;
  return (
    <div className="grid gap-8">
      <PageHeading title="Pizarras" action={canContribute(space) && <WhiteboardForm />} />
      {boards.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => (
            <article key={board.id} className="grid content-start gap-3">
              <Link href={`${path}/${board.id}`} className="group grid gap-2">
                <svg
                  viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
                  aria-hidden
                  className="aspect-[3/2] w-full rounded-lg border"
                >
                  <BoardPaper background={board.background} patternId={`paper-${board.id}`} />
                  {items
                    .filter((item) => item.board_id === board.id)
                    .slice(0, 40)
                    .reverse()
                    .map((item) => item.body && <BoardShape key={item.id} body={item.body} />)}
                </svg>
                <h2 className="section-title group-hover:text-primary">{board.title}</h2>
              </Link>
              {canContribute(space) && (
                <div className="flex flex-wrap gap-2">
                  <WhiteboardForm copy={board} />
                  {canManageContribution(space, board.user_id) && (
                    <ConfirmSpaceAction
                      label="Eliminar pizarra"
                      description="La pizarra dejará de estar disponible en la constelación. Los recuerdos que hayas exportado seguirán allí."
                      onConfirm={async () => {
                        await removeWhiteboard(space.active.id, board.id);
                        router.refresh();
                      }}
                    />
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Tu primer lienzo"
          description="Crea una pizarra para dibujar, escribir o guardar una composición."
        />
      )}
    </div>
  );
}

import { EmptyState } from "@/shared/components/empty-state";
import { listWhiteboards, getWhiteboard } from "../api/queries";
import { WhiteboardsList } from "../components/whiteboards-list";
import { WhiteboardEditor } from "../components/whiteboard-editor";

export async function WhiteboardsPage({ id }: { id: string }) {
  const boards = await listWhiteboards(id);
  if (!boards)
    return (
      <EmptyState
        title="Pizarras"
        description="Conecta Supabase para guardar y compartir pizarras."
      />
    );
  return <WhiteboardsList {...boards} />;
}

export async function WhiteboardPage({ space, id }: { space: string; id: string }) {
  const board = await getWhiteboard(space, id);
  return <WhiteboardEditor key={id} {...board} />;
}

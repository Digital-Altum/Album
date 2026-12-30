"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { ConfirmSpaceAction } from "@/modules/constellations/components/confirm-space-action";
import {
  canContribute,
  canManageContribution,
  constellationPath,
} from "@/modules/constellations/lib/context";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { Label } from "@/shared/components/ui/label";
import type { JournalCommentRow } from "@/shared/supabase/database";
import { postComment, deleteJournalItem } from "../api/mutations";

export function DeleteEntry({ id }: { id: string }) {
  const { active } = useSpace();
  const router = useRouter();
  return (
    <ConfirmSpaceAction
      label="Eliminar entrada"
      description="Se quitará el relato con sus comentarios. Los recuerdos y la pizarra permanecerán en la constelación."
      onConfirm={async () => {
        await deleteJournalItem(active.id, id, "journal_entries");
        router.replace(`${constellationPath(active.id)}/diario`);
        router.refresh();
      }}
    />
  );
}

export function JournalComments({ id, comments }: { id: string; comments: JournalCommentRow[] }) {
  const space = useSpace();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("comment") ?? "").trim();
    if (!body) return;
    setBusy(true);
    setMessage("");
    try {
      await postComment(space.active.id, id, body);
      form.reset();
      router.refresh();
    } catch {
      setMessage("No pudimos guardar el comentario.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="section-rule grid max-w-2xl gap-4">
      <h2 className="section-title">Comentarios</h2>
      {comments.length > 0 && (
        <ul className="divide-y">
          {comments.map((comment) => (
            <li key={comment.id} className="grid gap-2 py-3">
              <p className="font-medium text-sm">{comment.author_name}</p>
              <p className="muted whitespace-pre-wrap">{comment.body}</p>
              {canManageContribution(space, comment.user_id) && (
                <div>
                  <ConfirmSpaceAction
                    label="Eliminar comentario"
                    description="El comentario dejará de aparecer en la entrada."
                    onConfirm={async () => {
                      await deleteJournalItem(space.active.id, comment.id, "journal_comments");
                      router.refresh();
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {canContribute(space) && (
        <form onSubmit={submit} className="grid gap-3">
          <Label htmlFor="journal-comment">Escribir un comentario</Label>
          <Textarea id="journal-comment" name="comment" required maxLength={1500} />
          {message && <Alert>{message}</Alert>}
          <Button type="submit" disabled={busy} className="justify-self-start">
            Guardar comentario
          </Button>
        </form>
      )}
    </section>
  );
}

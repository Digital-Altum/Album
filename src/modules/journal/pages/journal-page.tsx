import Link from "next/link";
import { getSpaceContext } from "@/modules/constellations/api/context";
import {
  canContribute,
  canManageContribution,
  constellationPath,
} from "@/modules/constellations/lib/context";
import { formatDate } from "@/modules/memories/lib/dates";
import { Media } from "@/shared/components/media";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";
import { getJournal, getJournalEntry } from "../api/queries";
import { JournalForm } from "../components/journal-form";
import { DeleteEntry, JournalComments } from "../components/journal-comments";
import { moods } from "../lib/journal";

export async function JournalPage({ id }: { id: string }) {
  const [data, space] = await Promise.all([getJournal(id), getSpaceContext(id)]);
  if (!data)
    return <EmptyState title="Diario" description="Conecta Supabase para guardar relatos." />;
  return (
    <div className="grid gap-7">
      <PageHeading
        title="Diario"
        action={canContribute(space) && <JournalForm resources={data.resources} />}
      />
      {data.entries.length ? (
        <ol className="grid max-w-3xl gap-4">
          {data.entries.map((entry) => (
            <li key={entry.id} className="rounded-lg border bg-[#faf4e8] p-5 sm:p-7">
              <p className="text-sm text-primary">
                {formatDate(entry.entry_on)} · {entry.author_name}
                {entry.mood && ` · ${moods[entry.mood]}`}
              </p>
              <h2 className="section-title my-2">
                <Link
                  href={`${constellationPath(id)}/diario/${entry.id}`}
                  className="hover:text-primary"
                >
                  {entry.title}
                </Link>
              </h2>
              <p className="line-clamp-3 muted">{entry.story}</p>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          title="Un diario por escribir"
          description="Guarda un relato que quieras volver a leer."
        />
      )}
    </div>
  );
}

export async function JournalEntryPage({ space, id }: { space: string; id: string }) {
  const [data, context] = await Promise.all([getJournalEntry(space, id), getSpaceContext(space)]);
  const { entry, photos, comments, memoryIds, resources } = data;
  const base = constellationPath(space);
  return (
    <div className="grid gap-7">
      <Link href={`${base}/diario`} className="text-link w-fit">
        ← Diario
      </Link>
      <article className="grid max-w-3xl gap-5 rounded-lg border bg-[#faf4e8] p-5 sm:p-9">
        <p className="text-primary text-sm">
          {formatDate(entry.entry_on)} · {entry.author_name}
          {entry.mood && ` · ${moods[entry.mood]}`}
        </p>
        <h1 className="page-title">{entry.title}</h1>
        <p className="whitespace-pre-wrap leading-8">{entry.story}</p>
        {photos.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {photos.map((asset) => (
              <figure key={asset.id}>
                <div className="photo-frame aspect-[4/3]">
                  <Media memory={asset} viewer />
                </div>
                <figcaption className="muted mt-2 text-sm">{asset.title}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {entry.board_id && resources.boards.some(({ id }) => id === entry.board_id) && (
          <Link className="text-link w-fit" href={`${base}/pizarras/${entry.board_id}`}>
            Abrir pizarra vinculada
          </Link>
        )}
        {canManageContribution(context, entry.user_id) && (
          <div className="flex flex-wrap gap-2">
            <JournalForm entry={entry} resources={resources} memoryIds={memoryIds} />
            <DeleteEntry id={entry.id} />
          </div>
        )}
      </article>
      <JournalComments id={entry.id} comments={comments} />
    </div>
  );
}

import Link from "next/link";
import { LockKeyhole, Mail } from "lucide-react";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { canContribute, constellationPath } from "@/modules/constellations/lib/context";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";
import { getCapsule, getCapsules } from "../api/queries";
import { CapsuleForm } from "../components/capsule-form";
import { CapsuleAssetRemove, CapsuleControls } from "../components/capsule-controls";
import { capsuleDate, capsuleStates } from "../lib/capsule";

export async function TimeCapsulesPage({ id }: { id: string }) {
  const [result, context] = await Promise.all([getCapsules(id), getSpaceContext(id)]);
  if (!result)
    return (
      <EmptyState title="Cápsulas" description="Conecta Supabase para preparar una cápsula." />
    );
  return (
    <div className="grid gap-7">
      <PageHeading
        title="Cápsulas del tiempo"
        action={canContribute(context) && <CapsuleForm people={result.people} />}
      />
      {result.items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {result.items.map((item) => (
            <li key={item.id} className="rounded-xl border bg-secondary p-6">
              {item.state === "sealed" ? (
                <LockKeyhole className="text-primary" />
              ) : (
                <Mail className="text-primary" />
              )}
              <p className="mt-4 muted text-sm">
                {capsuleStates[item.state]} · {item.author_name}
              </p>
              <h2 className="section-title my-1">
                <Link
                  href={`${constellationPath(id)}/capsulas/${item.id}`}
                  className="hover:text-primary"
                >
                  {item.title}
                </Link>
              </h2>
              <p className="muted text-sm">
                Apertura · {capsuleDate.format(new Date(item.opens_at))} (Lima)
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Todavía no hay cápsulas"
          description="Guarda un mensaje para abrir en otra fecha."
        />
      )}
    </div>
  );
}

export async function TimeCapsulePage({ space, id }: { space: string; id: string }) {
  const { capsule, message, files, recipients, people, author } = await getCapsule(space, id);
  return (
    <div className="grid max-w-3xl gap-6">
      <Link href={`${constellationPath(space)}/capsulas`} className="text-link w-fit">
        ← Cápsulas
      </Link>
      <PageHeading
        title={capsule.title}
        description={`${capsuleStates[capsule.state]} · De ${capsule.author_name}`}
      />
      <p className="text-sm text-primary">
        Apertura · {capsuleDate.format(new Date(capsule.opens_at))} (Lima)
      </p>
      <CapsuleControls capsule={capsule} author={author} />
      {author && capsule.state === "draft" && (
        <div>
          <CapsuleForm
            capsule={capsule}
            initialMessage={message ?? ""}
            recipients={recipients.map(({ user_id }) => user_id)}
            people={people}
            fileCount={files.length}
          />
        </div>
      )}
      {message !== null ? (
        <div className="grid gap-5 rounded-xl border bg-[#faf4e8] p-5 sm:p-8">
          {author && capsule.state === "sealed" && (
            <p className="muted text-sm">
              Puedes leer el contenido porque tú escribiste la cápsula.
            </p>
          )}
          <p className="whitespace-pre-wrap leading-8">{message}</p>
          {files.length > 0 && (
            <ul className="grid gap-4">
              {files.map((file) => (
                <li key={file.id} className="grid gap-2 rounded-lg border p-3">
                  <p className="font-medium text-sm">{file.filename}</p>
                  {file.url &&
                    (file.mime_type.startsWith("image/") ? (
                      <img
                        src={file.url}
                        alt={file.filename}
                        referrerPolicy="no-referrer"
                        className="max-h-96 w-full rounded object-contain"
                      />
                    ) : file.mime_type.startsWith("audio/") ? (
                      <audio src={file.url} controls preload="none" className="max-w-full" />
                    ) : (
                      <video
                        src={file.url}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full rounded"
                      />
                    ))}
                  {file.original && file.preview_path && (
                    <a
                      href={file.original}
                      className="text-link w-fit text-sm"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Abrir original HEIC
                    </a>
                  )}
                  {author && capsule.state === "draft" && (
                    <div>
                      <CapsuleAssetRemove file={file} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="muted">El mensaje y los archivos aparecen al abrir la cápsula.</p>
      )}
    </div>
  );
}

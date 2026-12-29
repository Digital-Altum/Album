import Link from "next/link";
import { getLibrary } from "@/modules/memories/api/library";
import { requireSession } from "@/modules/auth/api/session";
import { Button } from "@/shared/components/ui/button";
import { Media } from "@/shared/components/media";
import { EmptyState } from "@/shared/components/empty-state";
import { MemoryViewer } from "@/modules/memories/components/memory-viewer";
import { MemoryGrid } from "@/modules/memories/components/memory-grid";
import { UploadDialog } from "@/modules/memories/components/upload-dialog";
import { GroupCard } from "@/modules/groups/components/group-card";
import { formatDate, localDay } from "@/modules/memories/lib/dates";
export default async function DashboardPage() {
  const [{ memories, groups, demo }, session] = await Promise.all([getLibrary(), requireSession()]);
  const hero = demo ? memories.find((m) => m.id === "2") : memories[0];
  const featured = demo
    ? memories.find((m) => m.id === "3")
    : memories.find((m) => m.story && m.id !== hero?.id);
  const today = localDay();
  const onThisDay = memories
    .filter(
      (m) =>
        m.captured_on.slice(5) === today.slice(5) && m.captured_on.slice(0, 4) < today.slice(0, 4),
    )
    .slice(0, 2);
  const albums = groups.slice(0, 4);
  const name =
    typeof session.user?.user_metadata?.display_name === "string"
      ? session.user.user_metadata.display_name
      : "";
  const favorites = memories.filter((m) => m.is_favorite).slice(0, 4);
  return (
    <div className="grid gap-12 md:gap-16">
      <section className="grid items-center gap-8 md:grid-cols-12 md:gap-10">
        <div className="grid content-center gap-5 md:col-span-5">
          <p className="text-xs font-medium text-primary">
            {formatDate(today)} · Tu espacio privado
          </p>
          <h1 className="page-title leading-[1.02]">
            {name ? `Hola, ${name}` : "Hay momentos que merecen quedarse."}
          </h1>
          <p className="max-w-md text-base leading-7 muted">
            {memories.length
              ? `Has guardado ${memories.filter((m) => m.media_type === "photo").length} fotografías y ${memories.filter((m) => m.media_type === "video").length} videos. Tómate un momento para volver a lo que importa.`
              : "Aquí comienza tu historia. Guarda fotografías, videos y palabras para volver a ellos siempre."}
          </p>
          <div>
            <Button asChild variant="outline">
              <Link href="/linea-del-tiempo">Recorrer mi línea del tiempo</Link>
            </Button>
          </div>
        </div>
        <div className="md:col-span-7">
          {hero ? (
            <MemoryViewer memories={[hero]} demo={demo} groups={groups}>
              <button className="block w-full text-left">
                <div className="photo-frame aspect-[16/10]">
                  <Media memory={hero} />
                </div>
                <div className="mt-3 flex flex-wrap justify-between gap-1 text-xs muted">
                  <span>{hero.title}</span>
                  <span>
                    {formatDate(hero.captured_on)} · {hero.location}
                  </span>
                </div>
              </button>
            </MemoryViewer>
          ) : (
            <div className="flex aspect-[16/10] items-center justify-center rounded-xl bg-secondary p-5">
              <EmptyState
                title="Tu primer recuerdo"
                description="Comienza con una foto o un video especial."
                action={<UploadDialog demo={demo} groups={groups} />}
              />
            </div>
          )}
        </div>
      </section>
      <section className="section-rule grid gap-8 md:grid-cols-12">
        <div className="md:col-span-7">
          <article className="grid gap-5 rounded-xl bg-secondary p-5 sm:p-7">
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span className="font-medium text-primary">Recuerdo destacado</span>
              {featured && (
                <span className="muted">
                  {formatDate(featured.captured_on)} · {featured.location}
                </span>
              )}
            </div>
            {featured ? (
              <div className="grid items-center gap-5 sm:grid-cols-2">
                <div className="photo-frame aspect-[4/3]">
                  <Media memory={featured} />
                </div>
                <div>
                  <h2 className="section-title">{featured.title}</h2>
                  <p className="my-3 leading-6 muted">«{featured.story}»</p>
                  <MemoryViewer memories={[featured]} demo={demo} groups={groups}>
                    <button className="text-link">Leer relato completo →</button>
                  </MemoryViewer>
                </div>
              </div>
            ) : (
              <p className="muted">Añade una historia a tus recuerdos para encontrarlos aquí.</p>
            )}
          </article>
        </div>
        <div className="md:col-span-5">
          <h2 className="section-title mb-4">En un día como hoy</h2>
          {onThisDay.length ? (
            <MemoryGrid memories={onThisDay} columns={2} groups={groups} demo={demo} />
          ) : (
            <p className="rounded-lg bg-secondary p-5 muted">
              Todavía no hay recuerdos de este día en años anteriores.
            </p>
          )}
        </div>
      </section>
      <section className="section-rule grid gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title">Álbumes recientes</h2>
          <Link href="/albumes" className="text-link">
            Ver todos los álbumes →
          </Link>
        </div>
        {albums.length ? (
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {albums.map((g) => (
              <GroupCard key={g.id} group={g} demo={demo} portrait />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Cada álbum, una historia"
            description="Agrupa tus recuerdos de viajes, familia o momentos especiales."
            action={
              <Button variant="outline" asChild>
                <Link href="/albumes">Crear un álbum</Link>
              </Button>
            }
          />
        )}
      </section>
      <section className="section-rule grid gap-8 md:grid-cols-12">
        <div className="grid gap-4 md:col-span-8">
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">Recuerdos recientes</h2>
            <Link className="text-link" href="/linea-del-tiempo">
              Ver todos
            </Link>
          </div>
          <MemoryGrid memories={memories.slice(0, 6)} columns={3} groups={groups} demo={demo} />
        </div>
        <div className="grid content-start gap-4 md:col-span-4">
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">Recuerdos favoritos</h2>
            <Link className="text-link" href="/favoritos">
              Ver todos
            </Link>
          </div>
          <MemoryGrid memories={favorites} columns={2} groups={groups} demo={demo} />
        </div>
      </section>
    </div>
  );
}

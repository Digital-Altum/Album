import Link from "next/link";
import { ArrowUpRight, Inbox, Plus } from "lucide-react";
import { AppShell } from "@/shared/components/layout/app-shell";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";
import { Button } from "@/shared/components/ui/button";
import { getCoverUrls, listConstellations } from "../api/context";
import { ConstellationForm } from "../components/constellation-form";
import { SpaceAvatar } from "../components/space-avatar";
import { CONSTELLATIONS_PATH, constellationPath } from "../lib/context";

export async function ConstellationsPage({ create }: { create: boolean }) {
  const { spaces, demo } = await listConstellations();
  if (create && !demo)
    return (
      <AppShell>
        <div className="grid gap-8">
          <Link href={CONSTELLATIONS_PATH} className="text-link w-fit">
            ← Mis constelaciones
          </Link>
          <PageHeading title="Crear constelación" />
          <ConstellationForm />
        </div>
      </AppShell>
    );

  const covers = await getCoverUrls(spaces);
  return (
    <AppShell demo={demo}>
      <div className="grid gap-8">
        <PageHeading
          title="Mis constelaciones"
          action={
            !demo && (
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <Link href="/solicitudes">
                    <Inbox /> Solicitudes
                  </Link>
                </Button>
                <Button asChild>
                  <Link href={`${CONSTELLATIONS_PATH}?crear=1`}>
                    <Plus /> Crear constelación
                  </Link>
                </Button>
              </div>
            )
          }
        />
        {spaces.length ? (
          <ul className="grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {spaces.map((space) => {
              const cover = space.cover_path && covers.get(space.cover_path);
              return (
                <li key={space.id} className="min-w-0">
                  <Link href={constellationPath(space.id)} className="group block rounded-lg">
                    <div className="photo-frame grid aspect-[4/3] place-items-center bg-secondary">
                      {cover ? (
                        <img
                          src={cover}
                          alt=""
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      ) : (
                        <SpaceAvatar avatar={space.avatar} className="size-16" />
                      )}
                    </div>
                    <div className="mt-3 flex justify-between gap-2">
                      <h2 className="section-title group-hover:text-primary">{space.name}</h2>
                      <ArrowUpRight className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
                    </div>
                    {space.description && (
                      <p className="mt-1 line-clamp-3 text-sm muted">{space.description}</p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            title="Tu primera constelación"
            description="Crea una constelación para guardar recuerdos. Puedes invitar a alguien después."
          />
        )}
      </div>
    </AppShell>
  );
}

import { notFound } from "next/navigation";
import { PageHeading } from "@/shared/components/page-heading";
import { serverClient } from "@/shared/supabase/server";
import { getCoverUrls, getSpaceContext } from "../api/context";
import { ConstellationForm } from "../components/constellation-form";
import { InvitationsPanel } from "../components/invitations-panel";
import { MembersPanel } from "../components/members-panel";

export async function ConstellationSettingsPage({ id }: { id: string }) {
  const { active, demo } = await getSpaceContext(id);
  if (demo) notFound();
  const db = await serverClient();
  const owner = active.role === "owner";
  const [people, invitations, covers] = await Promise.all([
    db.rpc("constellation_members", { p_space: id }),
    owner ? db.rpc("list_space_invitations", { p_space: id }) : null,
    owner ? getCoverUrls([active]) : null,
  ]);
  if (people.error || invitations?.error)
    throw new Error("No pudimos cargar la configuración.", {
      cause: people.error ?? invitations?.error,
    });

  return (
    <div className="grid gap-8">
      <PageHeading title="Configuración" description={active.name} />
      {owner && (
        <ConstellationForm
          existing={active}
          coverUrl={active.cover_path ? covers?.get(active.cover_path) : undefined}
        />
      )}
      {owner && (
        <InvitationsPanel
          spaceId={id}
          name={active.name}
          invitations={invitations?.data ?? []}
          full={people.data.length >= 5}
        />
      )}
      <MembersPanel members={people.data} />
    </div>
  );
}

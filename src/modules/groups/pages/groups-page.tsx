import { GroupCard } from "@/modules/groups/components/group-card";
import { GroupForm } from "@/modules/groups/components/group-form";
import { getLibrary } from "@/modules/memories/api/library";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";

export async function GroupsPage({ constellationId }: { constellationId: string }) {
  const { groups, demo } = await getLibrary(constellationId);

  return (
    <div className="grid gap-8">
      <PageHeading title="Álbumes" action={<GroupForm demo={demo} />} />
      {groups.length ? (
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} demo={demo} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Aún no hay álbumes"
          description="Reúne los recuerdos de un viaje, una celebración o una etapa de tu vida."
        />
      )}
    </div>
  );
}

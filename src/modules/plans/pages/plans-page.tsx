import { EmptyState } from "@/shared/components/empty-state";
import { getPlans } from "../api/queries";
import { PlansBoard } from "../components/plans-board";

export async function PlansPage({ id }: { id: string }) {
  const data = await getPlans(id);
  if (!data)
    return (
      <EmptyState
        title="Planes"
        description="Conecta Supabase para guardar planes y resultados de la ruleta."
      />
    );
  return <PlansBoard {...data} />;
}

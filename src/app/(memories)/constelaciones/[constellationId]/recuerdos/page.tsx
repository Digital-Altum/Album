import { MemoriesPage } from "@/modules/memories/pages/memories-page";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ constellationId: string }>;
  searchParams: Promise<{ q?: string; pagina?: string; recuerdo?: string }>;
}) {
  const [{ constellationId }, filters] = await Promise.all([params, searchParams]);
  return <MemoriesPage id={constellationId} filters={filters} />;
}

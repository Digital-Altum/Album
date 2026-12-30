import FavoritesPage from "@/modules/favorites/pages/favorites-page";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ constellationId: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  const [{ constellationId }, { pagina }] = await Promise.all([params, searchParams]);
  const raw = Number(pagina);
  const page = Number.isSafeInteger(raw) && raw > 0 && raw <= 100000 ? raw : 1;
  return <FavoritesPage constellationId={constellationId} page={page} />;
}

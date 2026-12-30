import TimelinePage from "@/modules/timeline/pages/timeline-page";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ constellationId: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const [{ constellationId }, { q }] = await Promise.all([params, searchParams]);
  return <TimelinePage constellationId={constellationId} query={typeof q === "string" ? q : ""} />;
}

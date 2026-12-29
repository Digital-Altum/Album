import TimelinePage from "@/modules/timeline/pages/timeline-page";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const q = (await searchParams).q;
  return <TimelinePage query={typeof q === "string" ? q : ""} />;
}

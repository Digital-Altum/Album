import { ConstellationsPage } from "@/modules/constellations/pages/constellations-page";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ crear?: string }>;
}) {
  return <ConstellationsPage create={(await searchParams).crear === "1"} />;
}

import { TimeCapsulePage } from "@/modules/time-capsules/pages/time-capsules-page";
export default async function Page({
  params,
}: {
  params: Promise<{ constellationId: string; capsuleId: string }>;
}) {
  const { constellationId, capsuleId } = await params;
  return <TimeCapsulePage space={constellationId} id={capsuleId} />;
}

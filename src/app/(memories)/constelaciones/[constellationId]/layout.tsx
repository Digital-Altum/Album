import type { ReactNode } from "react";
import { getSpaceContext } from "@/modules/constellations/api/context";
import { SpaceProvider } from "@/modules/constellations/components/space-provider";
import { constellationPath } from "@/modules/constellations/lib/context";
import { AppShell } from "@/shared/components/layout/app-shell";

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ constellationId: string }>;
}) {
  const { constellationId } = await params;
  const context = await getSpaceContext(constellationId);
  return (
    <SpaceProvider key={constellationId} value={context}>
      <AppShell
        basePath={constellationPath(constellationId)}
        name={context.active.name}
        demo={context.demo}
      >
        {children}
      </AppShell>
    </SpaceProvider>
  );
}

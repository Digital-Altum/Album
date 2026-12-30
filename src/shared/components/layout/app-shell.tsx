import type { ReactNode } from "react";
import { APP_NAME } from "@/shared/lib/brand";
import { Navigation } from "./navigation";

export function AppShell({
  children,
  basePath,
  name,
  demo,
}: {
  children: ReactNode;
  basePath?: string;
  name?: string;
  demo?: boolean;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navigation basePath={basePath} name={name} demo={demo} />
      {demo && (
        <p className="border-b bg-secondary px-4 py-2 text-center text-xs muted">
          Vista de muestra
        </p>
      )}
      <main className="container-page flex-1 py-8 wrap-anywhere md:py-12">{children}</main>
      <footer className="border-t border-border">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-6">
          <span className="font-display text-2xl">{APP_NAME}</span>
          <span className="text-xs muted">Hay momentos que merecen quedarse.</span>
        </div>
      </footer>
    </div>
  );
}

import { requireSession } from "@/modules/auth/api/session";
import { Navigation } from "@/shared/components/layout/navigation";
export const dynamic = "force-dynamic";
export default async function MemoriesLayout({ children }: { children: React.ReactNode }) {
  const { demo } = await requireSession();
  return (
    <div className="flex min-h-dvh flex-col">
      <Navigation />
      {demo && (
        <div className="border-b border-border bg-secondary px-4 py-2 text-center text-xs text-muted-foreground">
          Vista de muestra · Conecta Supabase para guardar tus propios recuerdos.
        </div>
      )}
      <main className="container-page flex-1 py-8 wrap-anywhere md:py-12">{children}</main>
      <footer className="border-t border-border">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-6">
          <span className="font-display text-2xl">Siempre</span>
          <span className="text-xs muted">Hay momentos que merecen quedarse.</span>
        </div>
      </footer>
    </div>
  );
}

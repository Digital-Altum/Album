import { Skeleton } from "@/shared/components/ui/skeleton";

export default function LoadingConstellation() {
  return (
    <div className="grid gap-6" role="status">
      <span className="sr-only">Cargando sección…</span>
      <Skeleton className="h-12 w-56 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="aspect-[4/3]" />
        <Skeleton className="aspect-[4/3]" />
      </div>
    </div>
  );
}

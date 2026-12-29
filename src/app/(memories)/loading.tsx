import { Skeleton } from "@/shared/components/ui/skeleton";
export default function Loading() {
  return (
    <div className="grid gap-7">
      <Skeleton className="h-16 w-52" />
      <div className="grid gap-5 md:grid-cols-2">
        <Skeleton className="aspect-[16/10]" />
        <Skeleton className="aspect-[16/10]" />
      </div>
    </div>
  );
}

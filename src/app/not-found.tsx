import Link from "next/link";
import { Button } from "@/shared/components/ui/button";
export default function NotFound() {
  return (
    <main className="container-page py-20">
      <h1 className="page-title">Esta página no está disponible.</h1>
      <Button asChild className="mt-5">
        <Link href="/constelaciones">Mis constelaciones</Link>
      </Button>
    </main>
  );
}

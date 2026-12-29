import Link from "next/link";
import { Button } from "@/shared/components/ui/button";
export default function NotFound() {
  return (
    <main className="container-page py-20">
      <h1 className="page-title">No encontramos ese recuerdo.</h1>
      <Button asChild className="mt-5">
        <Link href="/">Volver al inicio</Link>
      </Button>
    </main>
  );
}

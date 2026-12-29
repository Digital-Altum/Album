"use client";
import { Button } from "@/shared/components/ui/button";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid justify-items-center gap-4 py-20 text-center">
      <h1 className="page-title">No pudimos cargar tus recuerdos</h1>
      <p className="muted">Comprueba tu conexión y la configuración de Supabase.</p>
      <Button onClick={reset}>Volver a intentar</Button>
    </div>
  );
}

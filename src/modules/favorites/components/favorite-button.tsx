"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { setFavorite, type FavoriteKind } from "../api/mutations";
import { useSpace } from "@/modules/constellations/components/space-provider";

export function FavoriteButton({
  kind,
  id,
  title,
  favorite,
  demo,
  showLabel = false,
  className,
}: {
  kind: FavoriteKind;
  id: string;
  title: string;
  favorite: boolean;
  demo: boolean;
  showLabel?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const { active } = useSpace();
  const [pending, startTransition] = useTransition();
  const [pressed, setPressed] = useOptimistic(favorite);
  const [message, setMessage] = useState("");
  const label = pressed ? "Quitar de favoritos" : "Añadir a favoritos";

  return (
    <div className={cn("relative w-fit", className)}>
      <Button
        type="button"
        variant="outline"
        size={showLabel ? "default" : "icon"}
        className={pressed ? "text-primary" : undefined}
        aria-label={`Favorito: ${title}`}
        aria-pressed={pressed}
        title={demo ? "Disponible al conectar Supabase" : label}
        disabled={demo || pending}
        onClick={() => {
          setMessage("");
          startTransition(async () => {
            setPressed(!pressed);
            try {
              await setFavorite(active.id, kind, id, !pressed);
              router.refresh();
            } catch {
              setMessage("No pudimos actualizar el favorito. Intenta de nuevo.");
            }
          });
        }}
      >
        <Heart fill={pressed ? "currentColor" : "none"} aria-hidden />
        {showLabel && label}
      </Button>
      {message && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-40 rounded-md border bg-background p-2 text-xs"
        >
          {message}
        </p>
      )}
    </div>
  );
}

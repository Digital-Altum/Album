import { Heart, Moon, Sparkles, Sun } from "lucide-react";
import type { SpaceAvatar as Avatar } from "@/shared/supabase/database";
import { cn } from "@/shared/lib/utils";

const icons = { stars: Sparkles, moon: Moon, sun: Sun, heart: Heart };

export function SpaceAvatar({ avatar, className }: { avatar: Avatar; className?: string }) {
  const Icon = icons[avatar];
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-primary",
        className,
      )}
    >
      <Icon className="size-1/2" />
    </span>
  );
}

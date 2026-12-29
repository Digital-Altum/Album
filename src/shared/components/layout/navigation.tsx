"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Heart, Home, Images, MapPin, Menu, Search, UserRound } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Button } from "@/shared/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/components/ui/sheet";
import { cn } from "@/shared/lib/utils";

const links = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/linea-del-tiempo", label: "Línea del tiempo", icon: CalendarDays },
  { href: "/albumes", label: "Álbumes", icon: Images },
  { href: "/lugares", label: "Lugares", icon: MapPin },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
];
const profile = { href: "/perfil", label: "Mi perfil", icon: UserRound };

export function Navigation() {
  const path = usePathname();
  const router = useRouter();
  const isActive = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background">
      <div className="container-page flex min-h-16 items-center justify-between gap-6 py-2 lg:min-h-[76px]">
        <Link href="/" className="font-display text-[35px] leading-none tracking-tight">
          Siempre
        </Link>
        <nav aria-label="Navegación principal" className="hidden items-center gap-6 lg:flex">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "border-b-2 border-transparent py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground",
                isActive(href) && "border-primary text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <form
            className="relative hidden xl:block"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
              router.push(`/linea-del-tiempo?q=${encodeURIComponent(query)}`);
            }}
          >
            <Input
              name="q"
              type="search"
              aria-label="Buscar recuerdos"
              placeholder="Buscar..."
              className="w-40 rounded-full bg-secondary pr-9"
            />
            <button
              type="submit"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-label="Buscar"
            >
              <Search size={15} />
            </button>
          </form>
          <Button variant="outline" size="icon" asChild>
            <Link
              aria-label={profile.label}
              href={profile.href}
              aria-current={isActive(profile.href) ? "page" : undefined}
            >
              <UserRound />
            </Link>
          </Button>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="size-11 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[min(85vw,22rem)] overflow-y-auto">
            <SheetHeader className="px-6 pt-6">
              <SheetTitle className="font-display text-4xl font-normal">Siempre</SheetTitle>
              <SheetDescription className="sr-only">
                Navegación de tu álbum digital y perfil.
              </SheetDescription>
            </SheetHeader>
            <nav aria-label="Navegación principal" className="grid gap-1 px-4 pb-4">
              {[...links, profile].map(({ href, label, icon: Icon }) => (
                <SheetClose key={href} asChild>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm hover:bg-secondary",
                      isActive(href) && "bg-secondary font-medium text-primary",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                    {label}
                  </Link>
                </SheetClose>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Compass,
  Heart,
  Home,
  Images,
  Inbox,
  Mail,
  Menu,
  Pencil,
  NotebookPen,
  Settings,
  UserRound,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/components/ui/sheet";
import { APP_NAME } from "@/shared/lib/brand";
import { cn } from "@/shared/lib/utils";

const home = { suffix: "", label: "Inicio", icon: Home };
const settings = { suffix: "/configuracion", label: "Configuración", icon: Settings };
const plans = { suffix: "/planes", label: "Planes", icon: Compass };
const sections = [
  {
    label: "Recordar",
    links: [
      { suffix: "/recuerdos", label: "Recuerdos", icon: Images },
      { suffix: "/albumes", label: "Álbumes", icon: Images },
      { suffix: "/favoritos", label: "Favoritos", icon: Heart },
    ],
  },
  {
    label: "Crear",
    links: [
      { suffix: "/pizarras", label: "Pizarras", icon: Pencil },
      { suffix: "/diario", label: "Diario", icon: NotebookPen },
      { suffix: "/capsulas", label: "Cápsulas", icon: Mail },
    ],
  },
];

export function Navigation({
  basePath,
  name,
  demo,
}: {
  basePath?: string;
  name?: string;
  demo?: boolean;
}) {
  const path = usePathname();
  const shortcuts = demo ? [home] : [home, plans, settings];
  const selected = (suffix: string) =>
    path === basePath + suffix || Boolean(suffix && path.startsWith(basePath + suffix + "/"));

  return (
    <header className="sticky top-0 z-30 border-b bg-background">
      <div className="container-page flex min-h-16 items-center gap-3 py-2 sm:gap-5">
        <Link
          href="/constelaciones"
          className="shrink-0 font-display text-[32px] leading-none tracking-tight"
          aria-label={`${APP_NAME} · Mis constelaciones`}
        >
          {APP_NAME}
        </Link>
        {basePath && (
          <Link
            href={basePath}
            className="min-w-0 flex-1 truncate border-l pl-3 text-sm font-medium sm:pl-5"
          >
            {name}
          </Link>
        )}
        {!demo && (
          <Button
            variant="outline"
            size="icon"
            className={cn("shrink-0", !basePath && "ml-auto")}
            asChild
          >
            <Link
              href="/solicitudes"
              aria-label="Solicitudes"
              aria-current={path === "/solicitudes" ? "page" : undefined}
              title="Solicitudes"
            >
              <Inbox aria-hidden />
            </Link>
          </Button>
        )}
        {!demo && (
          <Button variant="outline" size="icon" className="shrink-0" asChild>
            <Link href="/perfil" aria-label="Mi perfil">
              <UserRound />
            </Link>
          </Button>
        )}
        {basePath && (
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Abrir menú"
                className="size-11 shrink-0 lg:hidden"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(85vw,22rem)] overflow-y-auto">
              <SheetHeader className="px-6 pt-6">
                <SheetTitle className="font-display text-3xl font-normal wrap-anywhere">
                  {name}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Navegación de esta constelación
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Navegación de la constelación" className="grid gap-1 px-4 pb-4">
                {shortcuts.map(({ suffix, label, icon: Icon }) => (
                  <SheetClose key={suffix} asChild>
                    <Link
                      href={basePath + suffix}
                      aria-current={selected(suffix) ? "page" : undefined}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm hover:bg-secondary",
                        selected(suffix) && "bg-secondary font-medium text-primary",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      {label}
                    </Link>
                  </SheetClose>
                ))}
                {sections.map((section) => (
                  <div key={section.label} className="mt-1 border-t pt-2">
                    <p className="px-3 text-xs font-medium muted">{section.label}</p>
                    {section.links.map(({ suffix, label, icon: Icon }) => (
                      <SheetClose key={suffix} asChild>
                        <Link
                          href={basePath + suffix}
                          aria-current={selected(suffix) ? "page" : undefined}
                          className={cn(
                            "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-secondary",
                            selected(suffix) && "bg-secondary font-medium text-primary",
                          )}
                        >
                          <Icon className="size-5" aria-hidden />
                          {label}
                        </Link>
                      </SheetClose>
                    ))}
                  </div>
                ))}
                <SheetClose asChild>
                  <Link
                    href="/constelaciones"
                    className="flex min-h-12 items-center px-3 text-sm text-primary"
                  >
                    ← Mis constelaciones
                  </Link>
                </SheetClose>
              </nav>
            </SheetContent>
          </Sheet>
        )}
      </div>
      {basePath && (
        <nav
          aria-label="Navegación de la constelación"
          className="container-page hidden flex-wrap items-center gap-x-6 lg:flex"
        >
          {shortcuts.map(({ suffix, label }) => (
            <Link
              key={suffix}
              href={basePath + suffix}
              aria-current={selected(suffix) ? "page" : undefined}
              className={cn(
                "border-b-2 border-transparent py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground",
                selected(suffix) && "border-primary text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
          {sections.map((section) => (
            <DropdownMenu key={section.label}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    section.links.some(({ suffix }) => selected(suffix)) && "text-primary",
                  )}
                >
                  {section.label}
                  <ChevronDown className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {section.links.map(({ suffix, label, icon: Icon }) => (
                  <DropdownMenuItem asChild key={suffix}>
                    <Link
                      href={basePath + suffix}
                      aria-current={selected(suffix) ? "page" : undefined}
                    >
                      <Icon aria-hidden />
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ))}
        </nav>
      )}
    </header>
  );
}

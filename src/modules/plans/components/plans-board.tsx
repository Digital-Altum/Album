"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutGrid, List } from "lucide-react";
import {
  canContribute,
  canManageContribution,
  constellationPath,
} from "@/modules/constellations/lib/context";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { ConfirmSpaceAction } from "@/modules/constellations/components/confirm-space-action";
import { formatDate } from "@/modules/memories/lib/dates";
import { EmptyState } from "@/shared/components/empty-state";
import { PageHeading } from "@/shared/components/page-heading";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { cn } from "@/shared/lib/utils";
import type { PlanDrawRow } from "@/shared/supabase/database";
import { deletePlan } from "../api/mutations";
import { priorityLabels, statusLabels, type Plan, type PlanResources } from "../lib/plan";
import { PlanForm } from "./plan-form";
import { PlanRoulette } from "./plan-roulette";

function Filter({
  label,
  value,
  setValue,
  options,
}: {
  label: string;
  value: string;
  setValue: (value: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <Select value={value} onValueChange={setValue}>
      <SelectTrigger aria-label={label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([key, name]) => (
          <SelectItem key={key} value={key}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PlansBoard({
  plans,
  resources,
  draws,
}: {
  plans: Plan[];
  resources: PlanResources;
  draws: PlanDrawRow[];
}) {
  const space = useSpace();
  const router = useRouter();
  const base = constellationPath(space.active.id);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [place, setPlace] = useState("all");
  const [currency, setCurrency] = useState("all");
  const [maximum, setMaximum] = useState("");
  const [view, setView] = useState<"cards" | "list">("cards");

  const placeNames = new Map(resources.places.map((item) => [item.id, item.name]));
  const albumNames = new Map(resources.albums.map((item) => [item.id, item.title]));
  const memoryNames = new Map(resources.memories.map((item) => [item.id, item.title]));
  const categoryNames = [...new Set(plans.map((plan) => plan.category))].sort();
  const currencies = [
    ...new Set(plans.flatMap((plan) => (plan.currency ? [plan.currency] : []))),
  ].sort();
  const search = query.trim().toLocaleLowerCase("es");
  const visible = plans.filter(
    (plan) =>
      (!search ||
        [plan.title, plan.description, plan.category, placeNames.get(plan.place_id ?? "")].some(
          (value) => value?.toLocaleLowerCase("es").includes(search),
        )) &&
      (category === "all" || category === plan.category) &&
      (status === "all" || status === plan.status) &&
      (place === "all" || place === plan.place_id) &&
      (currency === "all" || currency === plan.currency) &&
      (!maximum || currency === "all" || (plan.budget !== null && plan.budget <= Number(maximum))),
  );

  return (
    <div className="grid gap-8">
      <PageHeading
        title="Planes"
        action={canContribute(space) && <PlanForm resources={resources} />}
      />
      {plans.length ? (
        <>
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              <Input
                type="search"
                aria-label="Buscar planes"
                placeholder="Buscar planes…"
                className="min-w-40 flex-1"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <Button
                variant="outline"
                size="icon"
                type="button"
                aria-label="Vista de tarjetas"
                aria-pressed={view === "cards"}
                onClick={() => setView("cards")}
              >
                <LayoutGrid />
              </Button>
              <Button
                variant="outline"
                size="icon"
                type="button"
                aria-label="Vista de lista"
                aria-pressed={view === "list"}
                onClick={() => setView("list")}
              >
                <List />
              </Button>
              <Button variant="outline" asChild>
                <a href="#ruleta">Ir a la ruleta</a>
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
              <Filter
                label="Categoría"
                value={category}
                setValue={setCategory}
                options={[
                  ["all", "Todas las categorías"],
                  ...categoryNames.map((name): [string, string] => [name, name]),
                ]}
              />
              <Filter
                label="Estado"
                value={status}
                setValue={setStatus}
                options={[["all", "Todos los estados"], ...Object.entries(statusLabels)]}
              />
              <Filter
                label="Lugar"
                value={place}
                setValue={setPlace}
                options={[
                  ["all", "Todos los lugares"],
                  ...resources.places.map(({ id, name }): [string, string] => [id, name]),
                ]}
              />
              <Filter
                label="Moneda del presupuesto"
                value={currency}
                setValue={setCurrency}
                options={[
                  ["all", "Todas las monedas"],
                  ...currencies.map((name): [string, string] => [name, name]),
                ]}
              />
              <Input
                aria-label="Presupuesto máximo en la moneda elegida"
                type="number"
                min={0}
                step="0.01"
                placeholder="Presupuesto máximo"
                disabled={currency === "all"}
                value={maximum}
                onChange={(event) => setMaximum(event.target.value)}
              />
            </div>
          </div>
          {visible.length ? (
            <div className={cn("grid gap-5", view === "cards" && "sm:grid-cols-2 xl:grid-cols-3")}>
              {visible.map((plan) => (
                <article
                  key={plan.id}
                  id={`plan-${plan.id}`}
                  className={cn(
                    "scroll-mt-36 overflow-hidden rounded-xl border bg-card",
                    view === "list" && plan.coverUrl && "sm:grid sm:grid-cols-[12rem_1fr]",
                  )}
                >
                  {plan.coverUrl && (
                    <img
                      src={plan.coverUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="aspect-[16/9] w-full object-cover sm:h-full"
                    />
                  )}
                  <div className="grid content-start gap-3 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{statusLabels[plan.status]}</Badge>
                      <span className="muted text-xs">
                        {plan.category} · Prioridad {priorityLabels[plan.priority].toLowerCase()}
                      </span>
                    </div>
                    <h2 className="section-title">{plan.title}</h2>
                    {plan.description && (
                      <p className="whitespace-pre-wrap text-sm muted">{plan.description}</p>
                    )}
                    <div className="flex flex-wrap gap-3 text-sm muted">
                      {plan.place_id && (
                        <Link className="text-link" href={`${base}/lugares#lugar-${plan.place_id}`}>
                          {placeNames.get(plan.place_id) ?? "Ver lugar"}
                        </Link>
                      )}
                      {plan.target_on && <span>{formatDate(plan.target_on)}</span>}
                      {plan.budget !== null && (
                        <span>
                          {Number(plan.budget).toLocaleString("es-PE")} {plan.currency}
                        </span>
                      )}
                      {plan.visited_on && <span>Visita · {formatDate(plan.visited_on)}</span>}
                    </div>
                    {plan.notes && <p className="whitespace-pre-wrap text-sm">{plan.notes}</p>}
                    <div className="flex flex-wrap gap-3 text-sm">
                      {plan.reference_url && (
                        <a
                          className="text-link"
                          href={plan.reference_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Abrir enlace
                        </a>
                      )}
                      {plan.album_id && (
                        <Link className="text-link" href={`${base}/albumes/${plan.album_id}`}>
                          {albumNames.get(plan.album_id) ?? "Abrir álbum"}
                        </Link>
                      )}
                      {plan.memoryIds.map((id) => {
                        const title = memoryNames.get(id);
                        return (
                          title && (
                            <Link
                              key={id}
                              className="text-link"
                              href={`${base}/linea-del-tiempo?q=${encodeURIComponent(title)}`}
                            >
                              {title}
                            </Link>
                          )
                        );
                      })}
                    </div>
                    <p className="muted text-xs">Guardado por {plan.author_name}</p>
                    {canManageContribution(space, plan.user_id) && (
                      <div className="flex flex-wrap gap-2">
                        <PlanForm resources={resources} plan={plan} />
                        <ConfirmSpaceAction
                          label="Eliminar plan"
                          description="Se quitará el plan. Se conservarán el álbum, los recuerdos y los resultados de la ruleta."
                          onConfirm={async () => {
                            await deletePlan(space.active.id, plan.id);
                            router.refresh();
                          }}
                        />
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Ningún plan coincide"
              description="Cambia la búsqueda o los filtros."
            />
          )}
        </>
      ) : (
        <EmptyState
          title="Aún no hay planes"
          description="Guarda un deseo para volver a él o prueba la ruleta con una opción temporal."
        />
      )}
      <PlanRoulette
        plans={visible}
        people={resources.people}
        history={draws}
        canSpin={canContribute(space)}
      />
    </div>
  );
}

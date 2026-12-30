"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Dices, X } from "lucide-react";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { ConstellationMember, PlanDrawRow } from "@/shared/supabase/database";
import { acceptDraw } from "../api/mutations";
import { planIdeas, type Plan } from "../lib/plan";

type Option = { key: string; planId: string | null; title: string };
type Draw = { id: string; option: Option; people: string[] };
const colors = ["#8B4A34", "#8E9B85", "#DCC7A6", "#B96F56", "#D1CABC", "#68775F"];
const date = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" });

function randomIndex(length: number) {
  const values = new Uint32Array(1);
  const threshold = Math.floor(0x100000000 / length) * length;
  let value: number;
  do {
    value = crypto.getRandomValues(values)[0];
  } while (value >= threshold);
  return value % length;
}

export function PlanRoulette({
  plans,
  people,
  history,
  canSpin,
}: {
  plans: Plan[];
  people: ConstellationMember[];
  history: PlanDrawRow[];
  canSpin: boolean;
}) {
  const { active, userId } = useSpace();
  const router = useRouter();
  const uid = useId();
  const [selectedPeople, setSelectedPeople] = useState<string[]>(userId ? [userId] : []);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [temporary, setTemporary] = useState<Option[]>(() =>
    planIdeas.map(({ title }, index) => ({ key: `idea-${index}`, planId: null, title })),
  );
  const [draw, setDraw] = useState<Draw | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState(0);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const pending = plans.filter((plan) => plan.status === "pending");
  const options: Option[] = pending
    .filter((plan) => !excluded.includes(plan.id))
    .map((plan) => ({ key: plan.id, planId: plan.id, title: plan.title }));
  const selectedTitles = new Set(options.map(({ title }) => title.toLowerCase()));
  options.push(...temporary.filter(({ title }) => !selectedTitles.has(title.toLowerCase())));
  const participants = selectedPeople.filter((id) =>
    people.some((person) => person.user_id === id),
  );
  const segment = 360 / Math.max(options.length, 1);
  const background = options.length
    ? `conic-gradient(${options.map((_, index) => `${colors[index % colors.length]} ${segment * index}deg ${segment * (index + 1)}deg`).join(",")})`
    : undefined;

  function addTemporary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title") ?? "").trim();
    if (
      !title ||
      [...options, ...temporary].some(
        (option) => option.title.toLowerCase() === title.toLowerCase(),
      )
    )
      return;
    setTemporary((previous) => [...previous, { key: crypto.randomUUID(), planId: null, title }]);
    event.currentTarget.reset();
    setDraw(null);
  }

  function spin() {
    if (!options.length || !participants.length || busy || spinning) return;
    const index = randomIndex(options.length);
    const result = { id: crypto.randomUUID(), option: options[index], people: participants };
    const animate =
      options.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDraw(null);
    setMessage("");
    setTurn(Math.ceil(turn / 360) * 360 + 360 * (animate ? 4 : 1) - segment * (index + 0.5));
    if (!animate) {
      setDraw(result);
      return;
    }
    setSpinning(true);
    timer.current = setTimeout(() => {
      setDraw(result);
      setSpinning(false);
      timer.current = null;
    }, 750);
  }

  async function save() {
    if (!draw || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await acceptDraw(active.id, draw.id, draw.option, draw.people);
      setDraw(null);
      setMessage("Resultado guardado en el historial.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No pudimos guardar el resultado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section-rule grid gap-5" id="ruleta">
      <h2 className="section-title">Ruleta</h2>
      {canSpin && (
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid content-start justify-items-center gap-4 rounded-xl bg-secondary p-5 sm:p-7">
            <div className="relative mt-4 w-full max-w-60">
              <ChevronDown
                className="absolute -top-5 left-1/2 z-10 size-8 -translate-x-1/2 text-primary"
                aria-hidden
              />
              <div
                aria-hidden
                className="grid aspect-square w-full place-items-center rounded-full border-4 border-background bg-background shadow-sm transition-transform duration-700 motion-reduce:transition-none"
                style={{ background, transform: `rotate(${turn}deg)` }}
              >
                <span className="rounded-full bg-background p-3 text-primary">
                  <Dices />
                </span>
              </div>
            </div>
            <p className="text-center text-sm muted">
              {options.length === 1
                ? "Hay una sola opción."
                : options.length
                  ? `${options.length} opciones`
                  : "Agrega una opción temporal o selecciona un plan pendiente."}
            </p>
            <Button
              type="button"
              onClick={spin}
              disabled={!participants.length || !options.length || spinning || busy}
            >
              {spinning ? "Girando…" : draw ? "Girar de nuevo" : "Girar"}
            </Button>
            <div aria-live="polite" className="grid justify-items-center gap-3 text-center">
              {draw && (
                <>
                  <p className="section-title">{draw.option.title}</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void save()}
                    disabled={busy}
                  >
                    {busy ? "Guardando…" : "Aceptar resultado"}
                  </Button>
                </>
              )}
              {message && <Alert>{message}</Alert>}
            </div>
          </div>
          <div className="grid content-start gap-5">
            <fieldset disabled={busy || spinning} className="grid gap-2">
              <legend className="mb-2 font-medium">Participantes</legend>
              {people.map((person) => (
                <Label key={person.user_id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={participants.includes(person.user_id)}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setSelectedPeople((previous) =>
                        checked
                          ? [...previous, person.user_id]
                          : previous.filter((id) => id !== person.user_id),
                      );
                      setDraw(null);
                    }}
                  />
                  {person.display_name}
                </Label>
              ))}
            </fieldset>
            {pending.length > 0 && (
              <fieldset disabled={busy || spinning} className="grid max-h-52 gap-2 overflow-y-auto">
                <legend className="mb-2 font-medium">Planes pendientes de esta vista</legend>
                {pending.map((plan) => (
                  <Label key={plan.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!excluded.includes(plan.id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setExcluded((previous) =>
                          checked
                            ? previous.filter((id) => id !== plan.id)
                            : [...previous, plan.id],
                        );
                        setDraw(null);
                      }}
                    />
                    {plan.title}
                  </Label>
                ))}
              </fieldset>
            )}
            <form onSubmit={addTemporary} className="grid gap-2">
              <Label htmlFor={`${uid}-temporary`}>Opción temporal</Label>
              <div className="flex flex-wrap gap-2">
                <Input
                  id={`${uid}-temporary`}
                  name="title"
                  maxLength={120}
                  required
                  className="w-52 min-w-0 flex-1"
                />
                <Button type="submit" variant="outline" disabled={spinning || busy}>
                  Añadir
                </Button>
              </div>
            </form>
            {temporary.length > 0 && (
              <ul className="grid gap-2">
                {temporary.map((option) => (
                  <li key={option.key} className="flex items-center justify-between gap-3 text-sm">
                    {option.title}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Quitar ${option.title}`}
                      disabled={spinning || busy}
                      onClick={() => {
                        setTemporary((previous) =>
                          previous.filter(({ key }) => key !== option.key),
                        );
                        setDraw(null);
                      }}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      <div className="grid gap-3">
        <h3 className="font-medium">Resultados guardados</h3>
        {history.length ? (
          <ul className="divide-y rounded-lg border">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-baseline justify-between gap-2 p-3"
              >
                <strong className="font-medium">{entry.result}</strong>
                <span className="muted text-sm">
                  {entry.participants.join(", ")} · {date.format(new Date(entry.accepted_at))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">Los resultados que aceptes aparecerán aquí.</p>
        )}
      </div>
    </section>
  );
}

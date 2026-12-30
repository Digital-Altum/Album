"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  canContribute,
  canManageContribution,
  constellationPath,
} from "@/modules/constellations/lib/context";
import { useSpace } from "@/modules/constellations/components/space-provider";
import { uploadMemory } from "@/modules/memories/api/mutations";
import { localDay } from "@/modules/memories/lib/dates";
import { Alert } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import type { WhiteboardRow } from "@/shared/supabase/database";
import { useBoardItems, type Collaborator } from "../hooks/use-board-items";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  colorPresets,
  type BoardBody,
  type BoardItem,
  type BoardPoint,
} from "../lib/board";
import { exportBoard } from "../lib/export";
import { BoardPaper, BoardShape } from "./board-art";
import { WhiteboardForm } from "./whiteboard-form";

const tools = {
  pencil: "Lápiz",
  pen: "Bolígrafo",
  brush: "Pincel",
  highlighter: "Resaltador",
  eraser: "Borrador",
  rectangle: "Rectángulo",
  ellipse: "Óvalo",
  line: "Línea",
  text: "Texto",
  image: "Imagen",
  select: "Mover",
  hand: "Desplazar",
} as const;
type Tool = keyof typeof tools;
type Placement = { id: string; body: BoardBody | null; rank: number };
type Edit = { before: Placement; after: Placement };
type Gesture = { pointer: number; start: BoardPoint; draft: BoardBody; item: BoardItem | null };

function point(svg: SVGSVGElement, event: PointerEvent): BoardPoint | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [
    Math.round(x * 10) / 10,
    Math.round(y * 10) / 10,
    event.pressure,
    event.tiltX,
    event.tiltY,
  ];
}

export function WhiteboardEditor({
  board,
  items,
  people,
  photos,
}: {
  board: WhiteboardRow;
  items: BoardItem[];
  people: Collaborator[];
  photos: { id: string; title: string; url: string | null }[];
}) {
  const space = useSpace();
  const router = useRouter();
  const {
    items: objects,
    contributors,
    connected,
    saving,
    failed,
    message,
    save,
    retry,
  } = useBoardItems(board, items, people, space.userId);
  const canEdit = canContribute(space);
  const uid = useId();
  const svg = useRef<SVGSVGElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const pan = useRef<{ pointer: number; x: number; y: number; left: number; top: number } | null>(
    null,
  );
  const gesture = useRef<Gesture | null>(null);
  const frame = useRef<number | null>(null);
  const [preview, setPreview] = useState<{ body: BoardBody; id: string | null } | null>(null);
  const [tool, setTool] = useState<Tool>("pencil");
  const [color, setColor] = useState(colorPresets[0]);
  const [size, setSize] = useState(6);
  const [opacity, setOpacity] = useState(1);
  const [penOnly, setPenOnly] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [selection, setSelection] = useState<string | null>(null);
  const [undo, setUndo] = useState<Edit[]>([]);
  const [redo, setRedo] = useState<Edit[]>([]);
  const [control, setControl] = useState(false);
  const [notice, setNotice] = useState("");
  const urls = useMemo(() => new Map(photos.map(({ id, url }) => [id, url])), [photos]);
  const selectionItem = objects.find(({ id }) => id === selection);
  const path = `${constellationPath(space.active.id)}/pizarras`;

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  async function commit(id: string, body: BoardBody | null, rank: number, item?: BoardItem | null) {
    const before = { id, body: item?.body ?? null, rank: item?.rank ?? rank };
    const after = { id, body, rank };
    if (await save(id, body, rank, item?.version)) {
      setUndo((current) => [...current.slice(-49), { before, after }]);
      setRedo([]);
    }
  }

  function add(body: BoardBody) {
    const id = crypto.randomUUID();
    const rank = (objects.at(-1)?.rank ?? 0) + 1;
    void commit(id, body, rank);
    setSelection(id);
  }

  function down(event: ReactPointerEvent<SVGSVGElement>) {
    if (
      tool === "hand" &&
      event.pointerType === "mouse" &&
      event.button === 0 &&
      viewport.current
    ) {
      const { scrollLeft, scrollTop } = viewport.current;
      pan.current = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: scrollLeft,
        top: scrollTop,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (
      !canEdit ||
      event.button !== 0 ||
      !event.isPrimary ||
      tool === "hand" ||
      (penOnly && tool !== "select" && event.pointerType !== "pen")
    )
      return;
    const start = point(event.currentTarget, event.nativeEvent);
    if (!start) return;
    const target =
      event.target instanceof Element
        ? event.target.closest("[data-item]")?.getAttribute("data-item")
        : null;
    const item = target ? objects.find(({ id }) => id === target) : null;
    const style = { x: start[0], y: start[1], color, opacity, size };
    if (tool === "eraser") {
      if (item) void commit(item.id, null, item.rank, item);
      return;
    }
    if (tool === "text") {
      if (text.trim()) add({ ...style, kind: "text", text: text.trim() });
      else setNotice("Escribe el texto y toca el lienzo para colocarlo.");
      return;
    }
    if (tool === "image") {
      if (photo) add({ ...style, kind: "image", memoryId: photo, width: 220, height: 150 });
      else setNotice("Elige una foto para colocar en el lienzo.");
      return;
    }
    let draft: BoardBody;
    if (tool === "select") {
      setSelection(item?.id ?? null);
      if (!item?.body) return;
      draft = item.body;
    } else if (tool === "rectangle" || tool === "ellipse" || tool === "line") {
      draft = { ...style, kind: tool, width: 1, height: 1 };
    } else {
      draft = {
        ...style,
        kind: "stroke",
        x: 0,
        y: 0,
        points: [start],
        stylus: event.pointerType === "pen",
        tool,
        opacity: tool === "highlighter" ? Math.min(opacity, 0.35) : opacity,
        size: tool === "brush" || tool === "highlighter" ? Math.min(80, size * 3) : size,
      };
    }
    setNotice("");
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointer: event.pointerId,
      start,
      draft,
      item: tool === "select" ? (item ?? null) : null,
    };
    setPreview({ body: draft, id: tool === "select" ? (item?.id ?? null) : null });
  }

  function move(event: ReactPointerEvent<SVGSVGElement>) {
    const drag = pan.current;
    if (drag && drag.pointer === event.pointerId && viewport.current) {
      viewport.current.scrollLeft = drag.left + drag.x - event.clientX;
      viewport.current.scrollTop = drag.top + drag.y - event.clientY;
      return;
    }
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId) return;
    const native = event.nativeEvent;
    if (active.item?.body) {
      const next = point(event.currentTarget, native);
      if (!next) return;
      active.draft = {
        ...active.item.body,
        x: active.item.body.x + next[0] - active.start[0],
        y: active.item.body.y + next[1] - active.start[1],
      };
    } else if (active.draft.kind === "stroke") {
      const samples = native.getCoalescedEvents?.() ?? [];
      for (const sample of samples.length ? samples : [native]) {
        const next = point(event.currentTarget, sample);
        if (next && active.draft.points.length < 2200) active.draft.points.push(next);
      }
    } else if (
      active.draft.kind === "line" ||
      active.draft.kind === "ellipse" ||
      active.draft.kind === "rectangle"
    ) {
      const next = point(event.currentTarget, native);
      if (next)
        active.draft = {
          ...active.draft,
          width: next[0] - active.start[0],
          height: next[1] - active.start[1],
        };
    }
    if (frame.current === null)
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        if (gesture.current)
          setPreview({ body: { ...gesture.current.draft }, id: gesture.current.item?.id ?? null });
      });
  }

  function finish(event: ReactPointerEvent<SVGSVGElement>, cancel = false) {
    if (pan.current?.pointer === event.pointerId) {
      pan.current = null;
      return;
    }
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId) return;
    gesture.current = null;
    setPreview(null);
    if (cancel) return;
    if (active.item) {
      if (active.draft !== active.item.body)
        void commit(active.item.id, active.draft, active.item.rank, active.item);
    } else add(active.draft);
  }

  async function applyHistory(direction: "undo" | "redo") {
    const edit = (direction === "undo" ? undo : redo).at(-1);
    if (!edit) return;
    const expected = direction === "undo" ? edit.after : edit.before;
    const replacement = direction === "undo" ? edit.before : edit.after;
    const current = objects.find(({ id }) => id === expected.id);
    if (
      JSON.stringify(current?.body ?? null) !== JSON.stringify(expected.body) ||
      (current && current.rank !== expected.rank)
    ) {
      setNotice("Ese elemento cambió. Puedes editar su versión actual.");
      return;
    }
    if (await save(replacement.id, replacement.body, replacement.rank, current?.version)) {
      if (direction === "undo") {
        setUndo((list) => list.slice(0, -1));
        setRedo((list) => [...list, edit]);
      } else {
        setRedo((list) => list.slice(0, -1));
        setUndo((list) => [...list, edit]);
      }
    }
  }

  async function download(asMemory: boolean) {
    if (!svg.current || control) return;
    setControl(true);
    setNotice("");
    try {
      const png = await exportBoard(svg.current);
      const filename = `${board.title.replace(/[\\/:*?"<>|]/g, "-")}.png`;
      if (asMemory) {
        await uploadMemory(board.space_id, new File([png], filename, { type: "image/png" }), {
          title: board.title,
          story: "",
          location: "",
          captured_on: localDay(),
        });
        setNotice("Pizarra guardada como recuerdo.");
      } else {
        const url = URL.createObjectURL(png);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No pudimos exportar la pizarra.");
    } finally {
      setControl(false);
    }
  }

  function imageUrl(body: BoardBody) {
    return body.kind === "image" ? urls.get(body.memoryId) : undefined;
  }

  return (
    <div className="grid gap-5">
      <Link className="text-link w-fit" href={path}>
        ← Pizarras
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="page-title">{board.title}</h1>
        <div className="flex flex-wrap gap-2">
          {canManageContribution(space, board.user_id) && <WhiteboardForm board={board} />}
          <Button
            type="button"
            variant="outline"
            disabled={control}
            onClick={() => void download(false)}
          >
            Exportar PNG
          </Button>
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              disabled={control || saving > 0}
              onClick={() => void download(true)}
            >
              Guardar como recuerdo
            </Button>
          )}
        </div>
      </div>
      {canEdit && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg border p-3"
          role="group"
          aria-label="Herramientas de dibujo"
        >
          <Select
            value={tool}
            onValueChange={(value) => {
              if (Object.hasOwn(tools, value)) setTool(value as Tool);
            }}
          >
            <SelectTrigger aria-label="Herramienta">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(tools).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {colorPresets.map((preset) => (
            <button
              type="button"
              key={preset}
              className="size-8 rounded-full border-2 border-background ring-1 ring-border aria-pressed:ring-2 aria-pressed:ring-primary"
              style={{ background: preset }}
              aria-label={`Color ${preset}`}
              aria-pressed={color === preset}
              onClick={() => setColor(preset)}
            />
          ))}
          <Input
            type="color"
            aria-label="Elegir color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            className="w-12 px-1"
          />
          <Label className="flex items-center gap-2">
            Grosor
            <input
              type="range"
              min={1}
              max={30}
              value={size}
              onChange={(event) => setSize(Number(event.target.value))}
              className="w-20"
            />
          </Label>
          <Label className="flex items-center gap-2">
            Opacidad
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(opacity * 100)}
              onChange={(event) => setOpacity(Number(event.target.value) / 100)}
              className="w-20"
            />
          </Label>
          <Label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={penOnly}
              onChange={(event) => setPenOnly(event.target.checked)}
            />{" "}
            Solo lápiz
          </Label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!undo.length || saving > 0}
            onClick={() => void applyHistory("undo")}
          >
            Deshacer
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!redo.length || saving > 0}
            onClick={() => void applyHistory("redo")}
          >
            Rehacer
          </Button>
          {tool === "text" && (
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              aria-label="Texto para colocar en el lienzo"
              maxLength={500}
              placeholder="Escribe y toca el lienzo para colocar el texto"
            />
          )}
          {tool === "image" && (
            <Select value={photo || undefined} onValueChange={setPhoto}>
              <SelectTrigger aria-label="Foto">
                <SelectValue placeholder="Elige una foto para colocar" />
              </SelectTrigger>
              <SelectContent>
                {photos
                  .filter(({ url }) => url)
                  .map(({ id, title }) => (
                    <SelectItem key={id} value={id}>
                      {title}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Label className="flex items-center gap-2">
          Zoom{" "}
          <input
            type="range"
            min={1}
            max={2.5}
            step={0.1}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-24"
          />{" "}
          {Math.round(zoom * 100)} %
        </Label>
        <span className="muted" role="status">
          {failed ? "Guardado pendiente" : saving ? "Guardando…" : "Guardada"} ·{" "}
          {connected ? "En línea" : "Sin conexión en vivo"}
        </span>
        {failed > 0 && (
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            Reintentar
          </Button>
        )}
        {canEdit && selectionItem && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                void commit(
                  selectionItem.id,
                  selectionItem.body,
                  (objects.at(-1)?.rank ?? 0) + 1,
                  selectionItem,
                )
              }
            >
              Traer al frente
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                void commit(
                  selectionItem.id,
                  selectionItem.body,
                  (objects[0]?.rank ?? 0) - 1,
                  selectionItem,
                )
              }
            >
              Enviar al fondo
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void commit(selectionItem.id, null, selectionItem.rank, selectionItem)}
            >
              Quitar elemento
            </Button>
            <span className="muted">Elemento de {selectionItem.author_name}</span>
          </>
        )}
      </div>
      {(notice || message) && <Alert role="status">{notice || message}</Alert>}
      <div ref={viewport} className="max-h-[72dvh] overflow-auto rounded-lg border bg-secondary">
        <svg
          ref={svg}
          aria-label="Lienzo de la pizarra"
          viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
          width={BOARD_WIDTH}
          height={BOARD_HEIGHT}
          className="block h-auto max-w-none select-none"
          style={{
            width: `${zoom * 100}%`,
            touchAction: canEdit && tool !== "hand" && !penOnly ? "none" : "auto",
          }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={(event) => finish(event)}
          onPointerCancel={(event) => finish(event, true)}
        >
          <BoardPaper background={board.background} patternId={`${uid}-paper`} />
          {objects.map(
            (item) =>
              item.body &&
              preview?.id !== item.id && (
                <g key={item.id} data-item={item.id}>
                  <BoardShape body={item.body} imageUrl={imageUrl(item.body)} />
                </g>
              ),
          )}
          {preview && (
            <g data-no-export="true">
              <BoardShape body={preview.body} imageUrl={imageUrl(preview.body)} />
            </g>
          )}
        </svg>
      </div>
      <section className="grid gap-2">
        <h2 className="section-title">Aportaciones</h2>
        {contributors.length ? (
          <ul className="flex flex-wrap gap-2">
            {[...contributors]
              .sort((a, b) => b.changed_at.localeCompare(a.changed_at))
              .map((person) => (
                <li key={person.actor_id} className="rounded-full bg-secondary px-3 py-1 text-sm">
                  {person.actor_name}
                </li>
              ))}
          </ul>
        ) : (
          <p className="muted text-sm">Quienes hagan cambios aparecerán aquí.</p>
        )}
      </section>
    </div>
  );
}

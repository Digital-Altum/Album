"use client";

import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/shared/supabase/browser";
import { readAll } from "@/shared/supabase/read-all";
import type {
  WhiteboardChangeRow,
  WhiteboardItemRow,
  WhiteboardRow,
} from "@/shared/supabase/database";
import { sendBoardItem } from "../api/mutations";
import { readItem, type BoardBody, type BoardItem } from "../lib/board";

export type Collaborator = Pick<WhiteboardChangeRow, "actor_id" | "actor_name" | "changed_at">;
type Change = {
  id: string;
  operation: string;
  rank: number;
  version: number;
  body: BoardBody | null;
};

export function useBoardItems(
  board: WhiteboardRow,
  initial: BoardItem[],
  people: Collaborator[],
  userId: string | null,
) {
  const rows = useRef(new Map(initial.map((item) => [item.id, item])));
  const pending = useRef(new Map<string, { change: Change; error: boolean }>());
  const [items, setItems] = useState(initial);
  const [contributors, setContributors] = useState(people);
  const [connected, setConnected] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(0);
  const [failed, setFailed] = useState(0);

  function render() {
    const display = new Map(rows.current);
    for (const { change } of pending.current.values()) {
      const previous = display.get(change.id);
      display.set(change.id, {
        id: change.id,
        board_id: board.id,
        space_id: board.space_id,
        version: change.version,
        rank: change.rank,
        body: change.body,
        author_name: previous?.author_name ?? "Tú",
        created_by: previous?.created_by ?? userId ?? "",
        memory_id: change.body?.kind === "image" ? change.body.memoryId : null,
      });
    }
    setItems(
      [...display.values()]
        .filter((item) => item.body)
        .sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id)),
    );
    setSaving([...pending.current.values()].filter((item) => !item.error).length);
    setFailed([...pending.current.values()].filter((item) => item.error).length);
  }

  const redraw = useRef(render);
  useEffect(() => {
    redraw.current = render;
  });

  useEffect(() => {
    const db = browserClient();
    let cancelled = false;
    function accept(item: BoardItem) {
      if ((rows.current.get(item.id)?.version ?? 0) <= item.version)
        rows.current.set(item.id, item);
    }
    function remember(person: Collaborator) {
      if (!person.actor_id) return;
      setContributors((previous) => {
        const existing = previous.find((entry) => entry.actor_id === person.actor_id);
        return existing && existing.changed_at >= person.changed_at
          ? previous
          : [...previous.filter((entry) => entry.actor_id !== person.actor_id), person];
      });
    }
    async function resync() {
      try {
        const [current, authors] = await Promise.all([
          readAll<WhiteboardItemRow>(
            (a, b) =>
              db
                .from("whiteboard_items")
                .select("*")
                .eq("space_id", board.space_id)
                .eq("board_id", board.id)
                .order("id")
                .range(a, b),
            "No pudimos sincronizar la pizarra.",
          ),
          db.rpc("whiteboard_collaborators", { p_space: board.space_id, p_board: board.id }),
        ]);
        if (cancelled) return;
        for (const row of current) {
          const item = readItem(row);
          if (item) accept(item);
        }
        for (const person of authors.data ?? []) remember(person);
        redraw.current();
      } catch {
        if (!cancelled) setMessage("No pudimos recuperar las últimas aportaciones.");
      }
    }
    const filter = `board_id=eq.${board.id}`;
    const channel = db
      .channel(`pizarra:${board.id}`)
      .on("system", {}, (payload: { extension?: string; status?: string }) => {
        if (cancelled || payload.extension !== "postgres_changes") return;
        const ready = payload.status === "ok";
        setConnected(ready);
        if (ready) void resync();
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "whiteboard_items", filter },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          const item = readItem(payload.new as WhiteboardItemRow);
          if (item) {
            setConnected(true);
            accept(item);
            redraw.current();
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "whiteboard_changes", filter },
        (payload) => remember(payload.new as Collaborator),
      )
      .subscribe((status) => {
        if (cancelled) return;
        if (status !== "SUBSCRIBED") setConnected(false);
      });
    function refreshVisible() {
      if (document.visibilityState === "visible") void resync();
    }
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", refreshVisible);
      void db.removeChannel(channel);
    };
  }, [board.id, board.space_id]);

  async function submit(change: Change) {
    pending.current.set(change.id, { change, error: false });
    render();
    try {
      const result = await sendBoardItem(board.space_id, board.id, change);
      if (result.conflict) {
        pending.current.delete(change.id);
        const { data } = await browserClient()
          .from("whiteboard_items")
          .select("*")
          .eq("board_id", board.id)
          .eq("id", change.id)
          .maybeSingle();
        const latest = data && readItem(data);
        if (latest && (rows.current.get(change.id)?.version ?? 0) <= latest.version)
          rows.current.set(change.id, latest);
        setMessage("Otra persona cambió ese elemento. Se cargó su versión actual.");
        return false;
      }
      if (!result.item) throw new Error("Pizarra pendiente");
      if ((rows.current.get(change.id)?.version ?? 0) <= result.item.version)
        rows.current.set(change.id, result.item);
      pending.current.delete(change.id);
      return true;
    } catch {
      pending.current.set(change.id, { change, error: true });
      setMessage("Hay aportaciones pendientes de guardar.");
      return false;
    } finally {
      render();
    }
  }

  function save(id: string, body: BoardBody | null, rank: number, expectedVersion?: number) {
    if (pending.current.has(id)) return Promise.resolve(false);
    setMessage("");
    return submit({
      id,
      body,
      rank,
      operation: crypto.randomUUID(),
      version: expectedVersion ?? rows.current.get(id)?.version ?? 0,
    });
  }

  return {
    items,
    contributors,
    connected,
    message,
    saving,
    failed,
    save,
    retry() {
      setMessage("");
      for (const entry of pending.current.values()) if (entry.error) void submit(entry.change);
    },
  };
}

"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SpaceContext } from "../lib/context";

const ActiveSpaceContext = createContext<SpaceContext | null>(null);

export function SpaceProvider({ value, children }: { value: SpaceContext; children: ReactNode }) {
  return <ActiveSpaceContext.Provider value={value}>{children}</ActiveSpaceContext.Provider>;
}

export function useSpace() {
  const space = useContext(ActiveSpaceContext);
  if (!space) throw new Error("No se encontró el espacio activo.");
  return space;
}

"use client";

// Package version of src/app-shell/services.tsx: the host page owns where decks live, so
// md2slides' GitHub and AI services are left out. Templates stay in this browser's Wasm store.
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useEngine } from "@/engine/provider";
import { createTemplateRepository, type TemplateRepository } from "@/services/templates";

export interface Services {
  templates: TemplateRepository;
}

const Ctx = createContext<Services | null>(null);

export function ServicesProvider({ children, override }: { children: ReactNode; override?: Partial<Services> }) {
  const engine = useEngine();
  const services = useMemo<Services>(() => ({ templates: createTemplateRepository(engine), ...override }), [engine, override]);
  return <Ctx.Provider value={services}>{children}</Ctx.Provider>;
}

export function useServices(): Services {
  const s = useContext(Ctx);
  if (!s) throw new Error("useServices must be used inside <ServicesProvider>");
  return s;
}

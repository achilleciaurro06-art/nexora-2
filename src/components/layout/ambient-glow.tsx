"use client";

import { usePathname } from "next/navigation";
import { moduleOf, type ModuleKey } from "./modules";

/**
 * Sfumature ambientali dello sfondo: due bagliori localizzati agli angoli (viola e blu) e un accento ciano in basso.
 * Il tono cambia leggermente da sezione a sezione, senza mai diventare un colore dominante. Decorativo e statico.
 */
const GLOW: Record<ModuleKey, [string, string, string]> = {
  dashboard: ["105,54,223,.16", "40,120,235,.14", "8,165,185,.09"],
  clienti: ["105,54,223,.18", "40,120,235,.10", "8,165,185,.07"],
  preventivi: ["40,120,235,.16", "105,54,223,.12", "8,165,185,.08"],
  email: ["40,120,235,.15", "8,165,185,.12", "105,54,223,.08"],
  documenti: ["105,54,223,.14", "8,165,185,.12", "40,120,235,.09"],
  agenda: ["8,165,185,.13", "40,120,235,.14", "105,54,223,.10"],
  copilot: ["105,54,223,.18", "40,120,235,.15", "8,165,185,.10"],
  sistema: ["105,54,223,.12", "40,120,235,.10", "8,165,185,.06"],
};

export function AmbientGlow() {
  const [a, b, c] = GLOW[moduleOf(usePathname())];
  return <div aria-hidden className="nx-ambient no-print" style={{ ["--glow-a" as string]: `rgba(${a})`, ["--glow-b" as string]: `rgba(${b})`, ["--glow-c" as string]: `rgba(${c})` }} />;
}

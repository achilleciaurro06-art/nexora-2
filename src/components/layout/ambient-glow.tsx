"use client";

import { usePathname } from "next/navigation";
import { moduleOf, type ModuleKey } from "./modules";

/**
 * Sfumature ambientali dello sfondo: due bagliori localizzati agli angoli (viola e blu) e un accento ciano in basso.
 * Il tono cambia leggermente da sezione a sezione, senza mai diventare un colore dominante. Decorativo e statico.
 */
const GLOW: Record<ModuleKey, [string, string, string]> = {
  dashboard: ["56,189,248,.13", "37,99,235,.09", "99,102,241,.06"],
  clienti: ["99,102,241,.18", "37,99,235,.10", "56,189,248,.07"],
  preventivi: ["37,99,235,.16", "99,102,241,.12", "56,189,248,.08"],
  email: ["37,99,235,.15", "56,189,248,.12", "99,102,241,.08"],
  documenti: ["99,102,241,.14", "56,189,248,.12", "37,99,235,.09"],
  agenda: ["56,189,248,.13", "37,99,235,.14", "99,102,241,.10"],
  copilot: ["139,92,246,.16", "37,99,235,.15", "56,189,248,.10"],
  sistema: ["99,102,241,.12", "37,99,235,.10", "56,189,248,.06"],
};

export function AmbientGlow() {
  const [a, b, c] = GLOW[moduleOf(usePathname())];
  return <div aria-hidden className="nx-ambient no-print" style={{ ["--glow-a" as string]: `rgba(${a})`, ["--glow-b" as string]: `rgba(${b})`, ["--glow-c" as string]: `rgba(${c})` }} />;
}

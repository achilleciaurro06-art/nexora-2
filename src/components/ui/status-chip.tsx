import { Archive, Check, CircleDot, Clock, Minus, Pencil, Send, X, AlertTriangle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Codifica cromatica unica degli stati in tutta l'app. Il colore non è mai l'unico segnale: ogni chip ha testo e icona.
 * - warning (ambra, testo scuro per il contrasto): in preparazione, in attesa, da gestire
 * - success (verde): fatto, completato, positivo
 * - danger (rosso): perso, scaduto, errore, richiede attenzione
 * - neutral (grigio): chiuso o non attivo, senza un esito positivo
 * - info (blu): programmato / informativo, in attesa di una data
 */
export type Tone = "warning" | "success" | "danger" | "neutral" | "info";

export const TONE_CLASS: Record<Tone, string> = {
  warning: "border-warning bg-warning text-[#2b1a00]",
  success: "border-success-strong bg-success-strong text-white",
  danger: "border-danger bg-danger text-white",
  neutral: "border-neutral bg-neutral text-white",
  info: "border-link bg-link text-white",
};
/** Colore pieno per barre e indicatori (stessa semantica dei chip). */
export const TONE_BAR: Record<Tone, string> = {
  warning: "bg-gradient-to-r from-warning to-[#f6c460]", success: "bg-gradient-to-r from-success-strong to-[#2fc08f]", danger: "bg-gradient-to-r from-danger to-[#f0627a]",
  neutral: "bg-gradient-to-r from-neutral to-[#8a94ab]", info: "bg-gradient-to-r from-blue to-[#4aa0ff]",
};

export const TONE_ICON: Record<Tone, LucideIcon> = { warning: Clock, success: Check, danger: X, neutral: Minus, info: CircleDot };
export const ICON = { draft: Pencil, sent: Send, closed: Archive, alert: AlertTriangle } as const;

export function StatusChip({ tone, icon, round, className, children, ...rest }: { tone: Tone; icon?: LucideIcon; round?: boolean; className?: string; children: React.ReactNode } & Omit<React.HTMLAttributes<HTMLSpanElement>, "className" | "children">) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <span {...rest} className={cn("inline-flex items-center gap-1 whitespace-nowrap border px-2 py-0.5 text-xs font-medium", round ? "rounded-full" : "rounded-sm", TONE_CLASS[tone], className)}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {children}
    </span>
  );
}

import { Archive, Check, CircleDot, Clock, Info, Minus, Pencil, Send, X, AlertTriangle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Codifica cromatica unica degli stati in tutta l'app. Il colore non è mai l'unico segnale: ogni chip ha testo e icona.
 * - warning (indaco scuro): in preparazione, in attesa, da gestire / verificare
 * - progress (indaco): in corso, stati intermedi
 * - success (blu oceano): completato, operazione riuscita
 * - danger (rosso): solo errori reali, operazioni fallite, situazioni critiche
 * - neutral (grigio): chiuso o non attivo
 * - info (azzurro): informazioni, notifiche
 */
export type Tone = "warning" | "progress" | "success" | "danger" | "neutral" | "info";

export const TONE_CLASS: Record<Tone, string> = {
  warning: "border-warning bg-warning text-on-accent",          // indaco scuro: da gestire / in attesa / da verificare
  progress: "border-indigo-chip bg-indigo-chip text-on-accent",           // indaco: in corso, stati intermedi
  success: "border-success-strong bg-success-strong text-on-accent", // blu oceano: completato, riuscito
  danger: "border-danger bg-danger text-on-accent",             // rosso: solo errori reali e situazioni critiche
  neutral: "border-neutral bg-neutral text-white",          // grigio: chiuso o non attivo
  info: "border-sky bg-sky text-on-accent",                 // azzurro: informazioni
};
/** Colore pieno per barre e indicatori (stessa semantica dei chip). */
export const TONE_BAR: Record<Tone, string> = {
  warning: "bg-gradient-to-r from-indigo-strong to-indigo", progress: "bg-gradient-to-r from-indigo to-[#818cf8]", success: "bg-gradient-to-r from-success-strong to-ocean",
  danger: "bg-gradient-to-r from-danger to-danger-bright", neutral: "bg-gradient-to-r from-neutral to-[#8a94ab]", info: "bg-gradient-to-r from-sky to-[#7dd3fc]",
};

export const TONE_ICON: Record<Tone, LucideIcon> = { warning: Clock, progress: CircleDot, success: Check, danger: X, neutral: Minus, info: Info };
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

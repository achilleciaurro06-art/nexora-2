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
  warning: "border-warning/30 bg-warning/10 text-warning",
  progress: "border-white/15 bg-white/[0.06] text-foreground",
  success: "border-success/30 bg-success/10 text-success",
  danger: "border-danger/30 bg-danger/10 text-danger",
  neutral: "border-border bg-white/[0.03] text-muted",
  info: "border-white/15 bg-white/[0.04] text-[#d4d4d4]",
};
/** Colore pieno per barre e indicatori: monocromatico, con colore solo per gli stati. */
export const TONE_BAR: Record<Tone, string> = {
  warning: "bg-warning", progress: "bg-white", success: "bg-success",
  danger: "bg-danger", neutral: "bg-[#525252]", info: "bg-[#a1a1a1]",
};

export const TONE_ICON: Record<Tone, LucideIcon> = { warning: Clock, progress: CircleDot, success: Check, danger: X, neutral: Minus, info: Info };
export const ICON = { draft: Pencil, sent: Send, closed: Archive, alert: AlertTriangle } as const;

export function StatusChip({ tone, icon, round, className, children, ...rest }: { tone: Tone; icon?: LucideIcon; round?: boolean; className?: string; children: React.ReactNode } & Omit<React.HTMLAttributes<HTMLSpanElement>, "className" | "children">) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <span {...rest} className={cn("inline-flex items-center gap-1 whitespace-nowrap border px-2 py-0.5 text-[0.8125rem] font-medium", round ? "rounded-full" : "rounded-md", TONE_CLASS[tone], className)}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {children}
    </span>
  );
}

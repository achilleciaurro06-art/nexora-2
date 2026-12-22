import { Bell, BellRing, CheckSquare, Clock, FileText, FolderOpen, LayoutDashboard, Mail, Repeat, Settings, ShieldCheck, Sparkles, Users, type LucideIcon } from "lucide-react";

/**
 * Identità cromatica dei moduli: ogni sezione ha SEMPRE lo stesso colore (menu, intestazione di pagina, indicatori).
 * Il colore aiuta a orientarsi; gli stati (ambra/verde/rosso/grigio) hanno una codifica propria e separata.
 */
export type ModuleKey = "dashboard" | "clienti" | "preventivi" | "email" | "documenti" | "agenda" | "copilot" | "sistema";
export type ModuleStyle = { icon: LucideIcon; chip: string; onDark: string; bar: string };

const MONO = { chip: "bg-[#111] border border-line text-foreground", onDark: "text-muted", bar: "bg-foreground" };
const STYLE: Record<ModuleKey, Omit<ModuleStyle, "icon">> = {
  dashboard: MONO, clienti: MONO, preventivi: MONO, email: MONO, documenti: MONO, agenda: MONO, copilot: MONO, sistema: MONO,
};
const ICON: Record<ModuleKey, LucideIcon> = { dashboard: LayoutDashboard, clienti: Users, preventivi: FileText, email: Mail, documenti: FolderOpen, agenda: Clock, copilot: Sparkles, sistema: Settings };

export const moduleStyle = (k: ModuleKey, icon?: LucideIcon): ModuleStyle => ({ ...STYLE[k], icon: icon ?? ICON[k] });

/** Modulo di appartenenza di un percorso dell'app. */
export function moduleOf(path: string): ModuleKey {
  const p = "/" + (path.split("?")[0] ?? "").split("/").filter(Boolean)[0];
  if (p === "/dashboard") return "dashboard";
  if (p === "/clienti" || p === "/controllo-clienti") return "clienti";
  if (p === "/preventivi" || p === "/catalogo") return "preventivi";
  if (p === "/email" || p === "/analizza-email") return "email";
  if (p === "/documenti") return "documenti";
  if (["/promemoria", "/attivita", "/appuntamenti", "/followup", "/chiamate"].includes(p)) return "agenda";
  if (p === "/copilot") return "copilot";
  return "sistema";
}
export const NAV_ICON = { promemoria: BellRing, attivita: CheckSquare, appuntamenti: Clock, followup: Repeat, notifiche: Bell, admin: ShieldCheck } as const;

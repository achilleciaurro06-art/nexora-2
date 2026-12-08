import { Bell, BellRing, CheckSquare, Clock, FileText, FolderOpen, LayoutDashboard, Mail, Repeat, Settings, ShieldCheck, Sparkles, Users, type LucideIcon } from "lucide-react";

/**
 * Identità cromatica dei moduli: ogni sezione ha SEMPRE lo stesso colore (menu, intestazione di pagina, indicatori).
 * Il colore aiuta a orientarsi; gli stati (ambra/verde/rosso/grigio) hanno una codifica propria e separata.
 */
export type ModuleKey = "dashboard" | "clienti" | "preventivi" | "email" | "documenti" | "agenda" | "copilot" | "sistema";
export type ModuleStyle = { icon: LucideIcon; chip: string; onDark: string; bar: string };

const STYLE: Record<ModuleKey, Omit<ModuleStyle, "icon">> = {
  dashboard: { chip: "nx-grad-brand text-white", onDark: "text-[#93b4ff]", bar: "bg-primary" },
  clienti: { chip: "bg-gradient-to-br from-indigo to-primary text-white", onDark: "text-[#a5b4fc]", bar: "bg-indigo" },
  preventivi: { chip: "bg-gradient-to-br from-primary to-sky text-white", onDark: "text-[#93b4ff]", bar: "bg-primary" },
  email: { chip: "bg-gradient-to-br from-ocean to-sky text-white", onDark: "text-[#7dd3fc]", bar: "bg-ocean" },
  documenti: { chip: "bg-gradient-to-br from-indigo-strong to-indigo text-white", onDark: "text-[#a5b4fc]", bar: "bg-indigo-strong" },
  agenda: { chip: "bg-gradient-to-br from-ocean to-primary text-white", onDark: "text-[#7dd3fc]", bar: "bg-ocean" },
  copilot: { chip: "nx-grad-fusion text-white", onDark: "text-[#c4b5fd]", bar: "bg-ai" },
  sistema: { chip: "bg-head text-white", onDark: "text-[#aeb8dd]", bar: "bg-head" },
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

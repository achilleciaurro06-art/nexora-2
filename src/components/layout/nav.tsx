"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, CalendarDays, ChevronsLeft, ChevronsRight, FileText, FolderOpen, LayoutDashboard, Mail, MailSearch, MoreHorizontal, Radar, Settings, ShieldCheck, Sparkles, Users, X, CheckSquare, Clock, Repeat, BellRing } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "@/components/brand/logo";

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; };
const MAIN: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clienti", label: "Clienti", icon: Users },
  { href: "/controllo-clienti", label: "Controllo clienti", icon: Radar },
  { href: "/preventivi", label: "Preventivi", icon: FileText },
  { href: "/email", label: "Email", icon: Mail },
  { href: "/documenti", label: "Documenti", icon: FolderOpen },
  { href: "/analizza-email", label: "Analizza email", icon: MailSearch },
];
/** Agenda: raggruppa le sezioni già esistenti (nessuna route nuova). */
const AGENDA: Item[] = [
  { href: "/promemoria", label: "Promemoria", icon: BellRing },
  { href: "/attivita", label: "Attività", icon: CheckSquare },
  { href: "/appuntamenti", label: "Appuntamenti", icon: Clock },
  { href: "/followup", label: "Follow-up", icon: Repeat },
];
const COPILOT: Item = { href: "/copilot", label: "Copilot AI", icon: Sparkles };
const SETTINGS: Item = { href: "/impostazioni", label: "Impostazioni", icon: Settings };
const ADMIN: Item = { href: "/admin", label: "Amministrazione", icon: ShieldCheck };

const on = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

const EMAIL_CRM_HREFS = ["/controllo-clienti", "/email"];
type Props = { emailCrm?: boolean; isPlatformAdmin: boolean; labels?: Record<string, string>; badges?: Record<string, number>; unread: number; orgSlot: React.ReactNode; userSlot: React.ReactNode };

export function Sidebar({ emailCrm = false, isPlatformAdmin, labels = {}, badges = {}, unread, orgSlot, userSlot }: Props) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    // lettura della preferenza salvata (solo client): evita differenze tra server e primo render
    try {
      const saved = localStorage.getItem("nx_sidebar");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCollapsed(saved ? saved === "1" : window.innerWidth < 1024); // tablet: a icone; l'utente può espandere
    } catch { /* ignora */ }
  }, []);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem("nx_sidebar", c ? "0" : "1"); } catch { /* ignora */ } return !c; });
  const label = (i: Item) => labels[i.href] ?? i.label;

  const link = (i: Item) => {
    const active = on(path, i.href);
    const Icon = i.icon;
    const badge = badges[i.href] ?? 0;
    return (
      <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} title={collapsed ? label(i) : undefined}
        className={cn("nx-t group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[0.9375rem]",
          active ? "bg-[#1a1a1a] font-medium text-foreground" : "text-[#b4b4b4] hover:bg-white/[0.05] hover:text-foreground", collapsed && "justify-center px-0")}>
        <Icon strokeWidth={1.75} className={cn("size-[18px] shrink-0", active ? "text-foreground" : "text-[#a1a1a1] group-hover:text-foreground")} />
        {!collapsed && <span className="truncate">{label(i)}</span>}
        {badge > 0 && <span className={cn("rounded-md bg-white px-1.5 text-[0.75rem] font-semibold text-black", collapsed ? "absolute right-1.5 top-1" : "ml-auto")} aria-label={`${badge} non lette`}>{badge}</span>}
      </Link>
    );
  };
  const rule = <div role="separator" className="mx-3 my-3 h-px bg-line" />;
  const main = MAIN.filter((i) => emailCrm || !EMAIL_CRM_HREFS.includes(i.href));
  const core = main.filter((i) => ["/dashboard", "/clienti", "/controllo-clienti", "/preventivi"].includes(i.href));
  const comms = main.filter((i) => !core.includes(i));

  return (
    <aside className={cn("no-print sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-black md:flex", collapsed ? "w-[72px]" : "w-[272px]")}>
      <div className={cn("flex h-16 items-center px-4", collapsed ? "justify-center" : "justify-between")}>
        <Link href="/dashboard" aria-label="NEXUM home">{collapsed ? <LogoMark size={28} /> : <Logo />}</Link>
        {!collapsed && <button type="button" onClick={toggle} aria-label="Riduci la barra laterale" className="nx-t rounded-lg p-1.5 text-muted hover:bg-white/[0.06] hover:text-foreground"><ChevronsLeft className="size-4" /></button>}
      </div>
      {collapsed && <button type="button" onClick={toggle} aria-label="Espandi la barra laterale" className="nx-t mx-auto mt-1 rounded-lg p-1.5 text-muted hover:bg-white/[0.06] hover:text-foreground"><ChevronsRight className="size-4" /></button>}
      {!collapsed && <div className="px-4 pb-2 pt-1">{orgSlot}</div>}

      <nav className="flex-1 overflow-y-auto px-3 pb-2 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Principale">
        <div className="space-y-0.5">{core.map((i) => link(i))}</div>
        {comms.length > 0 && <>{rule}<div className="space-y-0.5">{comms.map((i) => link(i))}</div></>}
        {rule}
        <div className="space-y-0.5">{AGENDA.map((i) => link(i))}</div>
        {isPlatformAdmin && <>{rule}<div>{link(ADMIN)}</div></>}
      </nav>

      <div className="space-y-0.5 border-t border-line p-3">
        {link(COPILOT)}
        <Link href="/notifiche" aria-label={unread ? `Notifiche: ${unread} non lette` : "Notifiche"} title={collapsed ? "Notifiche" : undefined}
          className={cn("nx-t relative flex h-10 items-center gap-3 rounded-xl px-3 text-[0.9375rem] text-[#b4b4b4] hover:bg-white/[0.05] hover:text-foreground", on(path, "/notifiche") && "bg-[#1a1a1a] text-foreground", collapsed && "justify-center px-0")}>
          <Bell strokeWidth={1.75} className="size-[18px] shrink-0 text-[#a1a1a1]" />
          {!collapsed && <span>Notifiche</span>}
          {unread > 0 && <span className={cn("rounded-md bg-white px-1.5 text-[0.75rem] font-semibold text-black", collapsed ? "absolute right-1.5 top-1" : "ml-auto")}>{unread > 99 ? "99+" : unread}</span>}
        </Link>
        {link(SETTINGS)}
        <div className={cn("pt-2", collapsed && "hidden")}>{userSlot}</div>
      </div>
    </aside>
  );
}

/** Mobile: barra in basso con le sezioni principali; «Altro» apre le sezioni secondarie. */
export function BottomNav({ emailCrm = false, isPlatformAdmin, labels = {}, unread, userSlot }: { emailCrm?: boolean; isPlatformAdmin: boolean; labels?: Record<string, string>; unread: number; userSlot: React.ReactNode }) {
  const path = usePathname();
  // il pannello «Altro» è legato alla pagina in cui è stato aperto: cambiando pagina si chiude da solo
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const setOpen = (v: boolean) => setOpenAt(v ? path : null);
  const m = (href: string) => MAIN.find((i) => i.href === href)!;
  const primary: Item[] = [m("/dashboard"), m("/clienti"), m("/preventivi"), { href: "/promemoria", label: "Agenda", icon: CalendarDays }];
  const agendaOn = AGENDA.some((a) => on(path, a.href));
  const more: Item[] = [...(emailCrm ? [m("/controllo-clienti"), m("/email")] : []), m("/documenti"), m("/analizza-email"), ...AGENDA.slice(1), COPILOT, { href: "/notifiche", label: "Notifiche", icon: Bell }, SETTINGS, ...(isPlatformAdmin ? [ADMIN] : [])];
  const moreOn = more.some((m) => on(path, m.href)) && !agendaOn;
  return (
    <>
      <nav aria-label="Navigazione mobile" className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 nx-glass border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] md:hidden">
        {primary.map((i) => {
          const active = i.label === "Agenda" ? agendaOn : on(path, i.href);
          const Icon = i.icon;
          return (
            <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("nx-t flex flex-col items-center gap-0.5 py-2 text-xs", active ? "font-medium text-white" : "text-[#a1a1a1]")}>
              <Icon className="size-5" />{labels[i.href] ?? i.label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} aria-label="Altre sezioni" className={cn("nx-t relative flex flex-col items-center gap-0.5 py-2 text-xs", moreOn || open ? "text-white" : "text-[#a1a1a1]")}>
          <MoreHorizontal className="size-5" />Altro
          {unread > 0 && <span className="absolute right-[28%] top-1.5 size-2 rounded-full bg-white" />}
        </button>
      </nav>
      {open && (
        <div className="no-print fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Altre sezioni">
          <button type="button" aria-label="Chiudi" className="absolute inset-0 bg-deep/60" onClick={() => setOpen(false)} />
          <div className="nx-rise absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto nx-glass rounded-t-xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-foreground">
            <div className="mb-3 flex items-center justify-between"><Logo size={24} /><button type="button" onClick={() => setOpen(false)} aria-label="Chiudi" className="rounded-md p-2 hover:bg-white/10"><X className="size-5" /></button></div>
            <ul className="grid grid-cols-3 gap-2">
              {more.map((i) => {
                const Icon = i.icon;
                return (
                  <li key={i.href}>
                    <Link href={i.href} className={cn("nx-t flex h-20 flex-col items-center justify-center gap-1.5 rounded-lg text-xs", "border border-line bg-[#0a0a0a] hover:bg-white/[0.06]", on(path, i.href) && "border-sky/60")}>
                      <Icon className="size-5 text-muted" />{labels[i.href] ?? i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 border-t border-white/10 pt-3">{userSlot}</div>
          </div>
        </div>
      )}
    </>
  );
}

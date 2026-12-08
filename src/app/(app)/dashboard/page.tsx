import Link from "next/link";
import { redirect } from "next/navigation";
import { requireContext } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { formatEur } from "@/lib/money";
import { isoDayOffset } from "@/lib/dates";
import { QUOTE_STATUS_LABEL, type QuoteStatus } from "@/types/domain";
import { listAgenda } from "@/modules/agenda/queries";
import { agendaCounts, applyFilters, bucketAgenda } from "@/modules/agenda/agenda";
import { addDays, fmtDay, fmtTime, todayIn } from "@/lib/datetime";
import { listMembers, nameMap } from "@/modules/organizzazioni/queries";
import { RANGES, countByMonth, monthBuckets, parseRange, periodSummary, quotesByMonth, rangeStart } from "@/modules/dashboard/metrics";
import { TrendChart } from "@/modules/dashboard/trend-chart";
import { parseOrgSettings, parseUserPrefs } from "@/modules/impostazioni/settings";
import { can } from "@/server/auth/permissions";
import { emailCrmEnabled } from "@/lib/features";
import { loadSnapshot } from "@/modules/insights/snapshot";
import { buildSummary } from "@/modules/insights/rules";
import { ensureInsights, listInsights, markSeen } from "@/modules/insights/service";
import { AiSection } from "@/modules/insights/ui/ai-section";
import { DashboardChat } from "@/modules/copilot/ui/dashboard-chat";
import { DigitalTexture } from "@/components/brand/digital-texture";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Bell, ChevronRight, Plus, Upload, Users } from "lucide-react";
import { PixelFade } from "@/components/brand/pixel-fade";
import { quoteStatusBar } from "@/components/ui/status-badge";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  const db = await createClient();
  // primo accesso di un nuovo account senza casella collegata: schermata dedicata (una volta sola)
  if (emailCrmEnabled() && can(ctx.org.role, "data:write")) {
    const { data: onb } = await db.from("organizations").select("email_onboarding_pending").eq("id", ctx.org.organizationId).maybeSingle();
    if (onb?.email_onboarding_pending) redirect("/collega-email");
  }
  // primo accesso di una nuova azienda: profilo intelligente (solo chi può modificare le impostazioni; «Più tardi» lo salta)
  const { data: orgRow } = await db.from("organizations").select("settings").eq("id", ctx.org.organizationId).maybeSingle();
  const companyProfile = parseOrgSettings(orgRow?.settings).profile;
  // (con il collegamento email attivo, l'onboarding email viene prima e il profilo resta proposto dalla card in dashboard)
  if (!emailCrmEnabled() && companyProfile.status === "pending" && can(ctx.org.role, "settings:manage")) redirect("/benvenuto");
  const { data: prof } = await db.from("profiles").select("preferences").eq("id", ctx.userId).maybeSingle();
  const range = parseRange(sp.range ?? parseUserPrefs(prof?.preferences).appearance.dashboard_range);
  const orgId = ctx.org.organizationId;
  const now = new Date();
  const start = rangeStart(range.days, now);
  const startIso = start.toISOString();
  const startDay = startIso.slice(0, 10);
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString();
  const in7d = isoDayOffset(7);

  const [customers, quotes, openTasks, reminders, followUpsCount, followUpList, customerDates, doneTasks, recontact, events, billings] = await Promise.all([
    db.from("customers").select("id", { count: "exact", head: true }).eq("organization_id", orgId).is("deleted_at", null).is("archived_at", null),
    db.from("quotes").select("status, total_cents, issue_date").eq("organization_id", orgId).is("deleted_at", null).limit(5000),
    db.from("tasks").select("id, title, due_at, priority").eq("organization_id", orgId).is("deleted_at", null).in("status", ["todo", "in_progress"]).order("due_at", { nullsFirst: false }).limit(200),
    db.from("reminders").select("id, remind_at, tasks(title)").eq("organization_id", orgId).eq("status", "pending").lte("remind_at", in7).order("remind_at").limit(5),
    db.from("quotes").select("id", { count: "exact", head: true }).eq("organization_id", orgId).is("deleted_at", null).in("status", ["draft", "sent"]).not("follow_up_date", "is", null).lte("follow_up_date", in7d),
    db.from("quotes").select("id, number, follow_up_date, customers(name)").eq("organization_id", orgId).is("deleted_at", null).in("status", ["draft", "sent"]).not("follow_up_date", "is", null).lte("follow_up_date", in7d).order("follow_up_date").limit(5),
    db.from("customers").select("created_at").eq("organization_id", orgId).is("deleted_at", null).is("archived_at", null).gte("created_at", startIso).limit(5000),
    db.from("tasks").select("id", { count: "exact", head: true }).eq("organization_id", orgId).is("deleted_at", null).eq("status", "done").gte("completed_at", startIso),
    db.rpc("customers_to_recontact", { p_org: orgId, p_days: 60, p_limit: 5 }),
    db.from("activity_events").select("id, summary, created_at, entity, entity_id, customer_id").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(8),
    db.from("quote_billings").select("amount_cents").eq("organization_id", orgId).gte("billed_at", startDay).limit(5000),
  ]);

  const q = (quotes.data ?? []) as { status: QuoteStatus; total_cents: number; issue_date: string }[];
  const sum = (s: QuoteStatus) => q.filter((x) => x.status === s).reduce((n, x) => n + Number(x.total_cents), 0);
  const count = (s: QuoteStatus) => q.filter((x) => x.status === s).length;
  const year = now.getFullYear();
  const acceptedYear = q.filter((x) => x.status === "accepted" && new Date(x.issue_date).getFullYear() === year).reduce((n, x) => n + Number(x.total_cents), 0);
  const decided = count("accepted") + count("rejected");
  const rate = decided ? Math.round((count("accepted") / decided) * 100) : null;
  const tasks = openTasks.data ?? [];
  const overdue = tasks.filter((t) => t.due_at && new Date(t.due_at as string) < now);
  const statuses: QuoteStatus[] = ["draft", "sent", "accepted", "rejected", "expired"];
  const maxCount = Math.max(1, ...statuses.map(count));

  // periodo selezionato
  const inRange = q.filter((x) => x.issue_date >= startDay);
  const ps = periodSummary(inRange);
  const buckets = monthBuckets(start, now);
  const trend = quotesByMonth(inRange, buckets);
  const acquired = countByMonth((customerDates.data ?? []).map((c) => c.created_at as string), buckets);
  const acquiredTotal = acquired.reduce((n, r) => n + r.count, 0);

  const period = [
    { label: "Preventivi emessi", value: String(ps.count), sub: formatEur(ps.totalCents) },
    { label: "Accettati", value: formatEur(ps.acceptedCents), sub: `${ps.byStatus.accepted ?? 0} preventivi` },
    { label: "Fatturato registrato", value: formatEur((billings.data ?? []).reduce((n, b) => n + Number(b.amount_cents), 0)), sub: "importi realmente fatturati" },
    { label: "Persi / chiusi", value: String((ps.byStatus.rejected ?? 0) + (ps.byStatus.expired ?? 0)), sub: `${ps.byStatus.rejected ?? 0} persi` },
    { label: "In attesa", value: String((ps.byStatus.sent ?? 0) + (ps.byStatus.draft ?? 0)), sub: `${ps.byStatus.sent ?? 0} inviati · ${ps.byStatus.draft ?? 0} bozze` },
    { label: "Conversione", value: ps.conversionPct === null ? "—" : `${ps.conversionPct}%`, sub: ps.decided ? `su ${ps.decided} decisi` : "nessun preventivo deciso" },
    { label: "Nuovi clienti", value: String(acquiredTotal), sub: "nel periodo" },
    { label: "Attività completate", value: String(doneTasks.count ?? 0), sub: `${tasks.length} ancora aperte` },
  ];
  // lavoro di oggi: dati reali della vista agenda_items (attività, follow-up, appuntamenti, follow-up dei preventivi)
  const [agenda, agendaMembers] = await Promise.all([listAgenda(db, orgId, now), listMembers(db, orgId)]);
  const agendaNames = nameMap(agendaMembers);
  const ac = agendaCounts(agenda, now);
  const ab = bucketAgenda(agenda, now);
  const todayStr = todayIn(now);
  const nextApps = agenda.filter((i) => i.kind === "appointment" && i.is_open && i.when_date && i.when_date >= todayStr && i.when_date <= addDays(todayStr, 7)).sort((a, b) => (a.when_at ?? "").localeCompare(b.when_at ?? "")).slice(0, 5);
  const followUpsDue = agenda.filter((i) => (i.kind === "follow_up") && i.is_open && i.when_date && i.when_date <= todayStr).length;
  const workload = new Map<string, number>();
  for (const i of [...ab.overdue, ...ab.today, ...ab.upcoming]) workload.set(i.assignee_id ?? "none", (workload.get(i.assignee_id ?? "none") ?? 0) + 1);
  const workloadRows = [...workload.entries()].map(([k, n]) => ({ name: k === "none" ? "Non assegnati" : (agendaNames.get(k) ?? "—"), n })).sort((a, b) => b.n - a.n);
  const mineToday = applyFilters(ab.today, { assignee: ctx.userId }).length;
  const recontactRows = (recontact.data ?? []) as { customer_id: string; name: string; last_activity: string; open_quotes: number }[];

  // assistente AI: sintesi e segnalazioni su dati reali (regole, nessun costo AI); rigenerate al massimo ogni 30 minuti
  const snapshot = await loadSnapshot(db, orgId, now).catch(() => null);
  if (snapshot) await ensureInsights(db, orgId, now, undefined, snapshot).catch(() => undefined);
  const insights = await listInsights(db, orgId).catch(() => []);
  const seenBefore = new Set(insights.filter((i) => i.status !== "new").map((i) => i.id));
  await markSeen(orgId, ctx.userId, insights).catch(() => undefined);

  // elenchi di sola lettura per le sezioni «ultimi preventivi» e «clienti recenti» (stessi dati, stessa RLS)
  const [{ data: latestQuotes }, { data: recentCustomers }, { count: unreadCount }] = await Promise.all([
    db.from("quotes").select("id, number, title, status, total_cents, customers(name)").eq("organization_id", orgId).is("deleted_at", null).order("created_at", { ascending: false }).limit(5),
    db.from("customers").select("id, name, email, created_at").eq("organization_id", orgId).is("deleted_at", null).is("archived_at", null).order("created_at", { ascending: false }).limit(5),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", ctx.userId).is("read_at", null),
  ]);
  const issuedCents = q.filter((x) => x.status !== "draft").reduce((n, x) => n + Number(x.total_cents), 0);
  const hour = Number(new Intl.DateTimeFormat("it-IT", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(now));
  const greeting = hour < 5 ? "Buonanotte" : hour < 13 ? "Buongiorno" : hour < 18 ? "Buon pomeriggio" : "Buonasera";
  const firstName = (ctx.fullName ?? "").trim().split(/\s+/)[0] || null;
  const canWriteData = can(ctx.org.role, "data:write");
  const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

  const kpis = [
    { label: "Valore dei preventivi", value: formatEur(issuedCents), sub: "emessi (non è fatturato)", href: "/preventivi", tone: "text-foreground" },
    { label: "Preventivi in attesa", value: formatEur(sum("sent")), sub: `${count("sent")} attivi · ${count("draft")} in preparazione`, href: "/preventivi?status=sent", tone: "text-warning-ink" },
    { label: "Clienti", value: String(customers.count ?? 0), sub: "attivi", href: "/clienti", tone: "text-link" },
    { label: "Tasso di accettazione", value: rate === null ? "—" : `${rate}%`, sub: decided ? `${decided} preventivi decisi` : "nessun dato", href: undefined, tone: "text-success-strong" },
  ];
  const secondary = [
    { label: `Accettati ${year}`, value: formatEur(acceptedYear), href: "/preventivi?status=accepted" },
    { label: "Follow-up in scadenza", value: String(followUpsCount.count ?? 0), sub: "entro 7 giorni", href: "/promemoria" },
    { label: "Attività aperte", value: String(tasks.length), sub: `${overdue.length} in ritardo`, href: "/attivita" },
  ];
  const clientName = (v: unknown) => one(v as { name: string } | { name: string }[])?.name;

  return (
    <>
      {/* intestazione scura compatta con trama digitale discreta */}
      <header className="nx-surface-dark nx-grid-lines relative -mx-4 -mt-4 mb-6 overflow-hidden rounded-b-xl px-5 py-6 md:-mx-8 md:-mt-8 md:px-8" data-testid="dash-header">
        <DigitalTexture intensity="low" />
        <PixelFade side="right" tone="cyan" size={10} className="right-3 opacity-70 [mask-image:linear-gradient(to_left,black,transparent)] max-md:hidden" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-sky/90">{ctx.org.name}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white md:text-[1.85rem]">{greeting}{firstName ? `, ${firstName}` : ""}</h1>
            <p className="mt-0.5 text-sm text-slate-300">Panoramica di {ctx.org.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <nav className="flex gap-1 rounded-md bg-white/[0.08] p-1" aria-label="Periodo">
              {RANGES.map((r) => (
                <Link key={r.key} href={`/dashboard?range=${r.key}`} aria-current={r.key === range.key ? "true" : undefined}
                  className={`nx-t rounded-sm px-2.5 py-1.5 text-xs font-medium ${r.key === range.key ? "bg-[#eaf0ff] text-[#1b2a6e]" : "text-slate-200 hover:bg-white/10"}`}>{r.label}</Link>
              ))}
            </nav>
            {canWriteData && (
              <>
                <Link href="/clienti/nuovo" className={buttonVariants({ size: "default", variant: "glass" })}><Users className="size-4" />Nuovo cliente</Link>
                <Link href="/documenti" className={buttonVariants({ size: "default", variant: "glass" })}><Upload className="size-4" />Carica documento</Link>
                <Link href="/preventivi/nuovo" className={buttonVariants({ size: "default", variant: "light" })}><Plus className="size-4" />Nuovo preventivo</Link>
              </>
            )}
            <Link href="/notifiche" aria-label="Apri le notifiche" className="nx-t relative rounded-md bg-white/10 p-2.5 text-slate-200 hover:bg-white/10"><Bell className="size-[18px]" />{(unreadCount ?? 0) > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-sm bg-sky px-1 text-center text-xs font-bold text-carbon">{unreadCount}</span>}</Link>
            <Link href="/impostazioni/profilo" aria-label="Apri il profilo" className="nx-t rounded-full ring-2 ring-white/20 hover:ring-sky/70"><Avatar name={ctx.fullName ?? ctx.email} size={36} /></Link>
          </div>
        </div>
      </header>

      {/* pipeline dei preventivi: una sola fascia con tutte le fasi */}
      <section aria-label="Pipeline dei preventivi" className="mb-8" data-testid="pipeline">
        <Panel>
          <PanelHead title="Pipeline dei preventivi" href="/preventivi" link="Apri i preventivi" />
          <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-5">
            {statuses.map((st) => (
              <Link key={st} href={`/preventivi?status=${st}`} className="nx-t block bg-card px-5 py-4 hover:bg-subtle max-lg:last:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{QUOTE_STATUS_LABEL[st]}</p>
                <p className="mt-1.5 text-[1.75rem] font-bold leading-none tabular-nums sm:text-[2.25rem]">{count(st)}</p>
                <p className="mt-1.5 text-xs text-muted">{formatEur(sum(st))}</p>
                <span className="mt-3 block h-1.5 bg-line"><span className={`nx-grow-x block h-1.5 ${quoteStatusBar(st)}`} style={{ width: `${(count(st) / maxCount) * 100}%` }} /></span>
              </Link>
            ))}
          </div>
        </Panel>
      </section>

      {/* UNA fascia con le cifre del giorno, poi agenda e carico di lavoro nello stesso pannello */}
      <section aria-label="Il lavoro di oggi" className="mb-8" data-testid="today-work">
        <Panel>
          <PanelHead title="Cosa fare oggi" href="/promemoria" link="Apri i promemoria" />
          <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-4">
            <Stat href="/promemoria?vista=oggi" label="Da completare oggi" value={ac.today} testid="dash-today" sub={`${mineToday} assegnati a te`} />
            <Stat href="/promemoria?vista=ritardo" label="Scaduti" value={ac.overdue} testid="dash-overdue" sub={`${ac.urgent} urgenti`} valueClass={ac.overdue > 0 ? "text-danger" : undefined} />
            <Stat href="/followup" label="Follow-up da effettuare" value={followUpsDue} testid="dash-followups" sub="con data di oggi o passata" valueClass="text-warning-ink" />
            <Stat href="/appuntamenti?vista=elenco" label="Appuntamenti (7 giorni)" value={nextApps.length} testid="dash-appointments" sub={nextApps[0] ? `Prossimo: ${fmtDay(nextApps[0].when_date!)} ${fmtTime(nextApps[0].when_at!)}` : "nessuno in programma"} valueClass="text-link" />
          </div>
          <div className="grid gap-px border-t border-line bg-line lg:grid-cols-2">
            <div className="bg-card p-5">
              <h3 className="mb-2 text-sm font-semibold">Prossimi appuntamenti</h3>
              {nextApps.length === 0 ? <p className="text-sm text-muted">Nessun appuntamento nei prossimi 7 giorni.</p> : (
                <ul className="text-sm">{nextApps.map((a) => <li key={a.id} className="flex justify-between gap-3 border-t border-line py-2 first:border-t-0"><Link className="truncate text-link hover:underline" href={a.href}>{a.title}</Link><span className="shrink-0 text-xs font-semibold tabular-nums text-muted">{fmtDay(a.when_date!)} {fmtTime(a.when_at!)}</span></li>)}</ul>
              )}
            </div>
            <div className="bg-card p-5" data-testid="workload">
              <h3 className="mb-2 text-sm font-semibold">Carico di lavoro (elementi aperti per responsabile)</h3>
              {workloadRows.length === 0 ? <p className="text-sm text-muted">Nessun elemento aperto.</p> : (
                <ul className="text-sm">{workloadRows.map((w) => <li key={w.name} className="flex justify-between gap-3 border-t border-line py-2 first:border-t-0"><span>{w.name}</span><span className="font-semibold tabular-nums text-muted">{w.n}</span></li>)}</ul>
              )}
            </div>
          </div>
        </Panel>
      </section>

      {/* il Copilot è il protagonista: grande, in alto, subito dopo l'intestazione */}
      <aside aria-label="NEXUM Intelligence" className="mb-8" data-testid="copilot-hero">
        {can(ctx.org.role, "ai:use") ? <DashboardChat canConfirm={canWriteData} /> : (
          <Card><h2>NEXUM Intelligence</h2><p className="mt-1 text-base text-muted">Il tuo ruolo non prevede l&apos;uso del Copilot.</p></Card>
        )}
      </aside>
      {companyProfile.status !== "confirmed" && can(ctx.org.role, "settings:manage") && (
        <Link href="/benvenuto" data-testid="profile-cta" className="nx-t mb-8 flex items-center justify-between gap-4 rounded-lg bg-card px-5 py-4 shadow-card text-lg font-semibold hover:bg-subtle">
          <span>Racconta la tua azienda al Copilot: risponderà in modo più preciso</span><ChevronRight className="size-5 shrink-0" />
        </Link>
      )}



      {snapshot && <AiSection summary={buildSummary(snapshot)} insights={insights} seenBefore={seenBefore} canWrite={canWriteData} canUseAi={can(ctx.org.role, "ai:use")} />}

      {/* UNA sezione operativa: preventivi, clienti e attività in tre colonne continue */}
      <section aria-label="Operatività" className="mb-8" data-testid="attention">
        <Panel>
          <div className="grid gap-px bg-line lg:grid-cols-3">
            <div className="bg-card p-5">
              <ColHead title="Preventivi" href="/preventivi" link="Tutti" />
              {(latestQuotes ?? []).length === 0 ? <p className="text-sm text-muted">Nessun preventivo ancora.</p> : (
                <ul>
                  {(latestQuotes ?? []).map((x) => (
                    <li key={x.id as string}><Link href={`/preventivi/${x.id}`} className={ROW}>
                      <span className="min-w-0"><span className="block truncate font-medium">{x.number as string}{clientName(x.customers) ? ` · ${clientName(x.customers)}` : ""}</span><span className="block truncate text-xs text-muted">{(x.title as string | null) ?? "Senza oggetto"}</span></span>
                      <span className="shrink-0 text-right"><span className="block font-medium tabular-nums">{formatEur(x.total_cents as number)}</span><StatusBadge status={x.status as QuoteStatus} className="mt-0.5" /></span>
                    </Link></li>
                  ))}
                </ul>
              )}
              <SubHead title="Follow-up imminenti" href="/promemoria" link="Tutti" />
              {(followUpList.data ?? []).length === 0 ? <p className="text-sm text-muted">Nessun follow-up in scadenza nei prossimi 7 giorni.</p> : (
                <ul className="text-sm">
                  {(followUpList.data ?? []).map((f) => {
                    const late = (f.follow_up_date as string) < isoDayOffset(0);
                    return (
                      <li key={f.id as string}><Link className={ROW} href={`/preventivi/${f.id}`}>
                        <span className="truncate">{f.number as string}{clientName(f.customers) ? ` · ${clientName(f.customers)}` : ""}</span>
                        <span className={`shrink-0 text-xs ${late ? "font-semibold text-danger" : "text-muted"}`}>{new Date(f.follow_up_date as string).toLocaleDateString("it-IT")}</span>
                      </Link></li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="bg-card p-5">
              <ColHead title="Clienti recenti" href="/clienti" link="Tutti" />
              {(recentCustomers ?? []).length === 0 ? <p className="text-sm text-muted">Nessun cliente ancora.</p> : (
                <ul>
                  {(recentCustomers ?? []).map((c) => (
                    <li key={c.id as string}><Link href={`/clienti/${c.id}`} className={`${ROW} !justify-start`}>
                      <Avatar name={c.name as string} size={32} />
                      <span className="min-w-0"><span className="block truncate font-medium">{c.name as string}</span><span className="block truncate text-xs text-muted">{(c.email as string | null) ?? "—"}</span></span>
                    </Link></li>
                  ))}
                </ul>
              )}
              <SubHead title="Clienti da ricontattare" hint="Nessuna interazione da oltre 60 giorni" />
              {recontactRows.length === 0 ? <p className="text-sm text-muted">Nessun cliente da ricontattare.</p> : (
                <ul className="text-sm">
                  {recontactRows.map((c) => (
                    <li key={c.customer_id}><Link className={ROW} href={`/clienti/${c.customer_id}`}>
                      <span className="truncate text-link">{c.name}</span>
                      <span className="shrink-0 text-xs text-muted">{Math.floor((now.getTime() - new Date(c.last_activity).getTime()) / 86_400_000)} gg{Number(c.open_quotes) > 0 ? ` · ${c.open_quotes} aperti` : ""}</span>
                    </Link></li>
                  ))}
                </ul>
              )}
            </div>
            <div className="bg-card p-5">
              <ColHead title="Da fare" href="/attivita" link="Tutte" />
              {tasks.length === 0 ? <p className="text-sm text-muted">Nessuna attività aperta.</p> : (
                <ul className="text-sm">
                  {tasks.slice(0, 7).map((t) => (
                    <li key={t.id as string}><Link href={`/attivita/${t.id}`} className={ROW}><span className="truncate">{t.title as string}</span>
                      <span className={`shrink-0 text-xs ${t.due_at && new Date(t.due_at as string) < now ? "font-semibold text-danger" : "text-muted"}`}>{t.due_at ? new Date(t.due_at as string).toLocaleDateString("it-IT") : "—"}</span></Link></li>
                  ))}
                </ul>
              )}
              {(reminders.data ?? []).length > 0 && (
                <>
                  <SubHead title="Promemoria (7 giorni)" />
                  <ul className="text-sm text-muted">
                    {(reminders.data ?? []).map((r) => {
                      const t = Array.isArray(r.tasks) ? r.tasks[0] : r.tasks;
                      return <li key={r.id as string} className="border-t border-line py-2 first:border-t-0">{new Date(r.remind_at as string).toLocaleDateString("it-IT")} · {(t as { title: string } | null)?.title}</li>;
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>
        </Panel>
      </section>

      <details className="group mt-2" data-testid="dash-stats">
        <summary className="mb-4 flex cursor-pointer list-none items-center gap-2 text-xl font-bold marker:hidden"><ChevronRight className="size-5 transition-transform group-open:rotate-90" />Andamento e statistiche</summary>
        <Panel>
          {/* fascia principale: le quattro cifre chiave in linea */}
          <div className="grid grid-cols-2 gap-px bg-line xl:grid-cols-4">
            {kpis.map((k) => <Stat key={k.label} href={k.href} label={k.label} value={k.value} sub={k.sub} valueClass={`${k.tone} sm:!text-[2rem]`} />)}
          </div>
          {/* periodo selezionato */}
          <div className="grid grid-cols-2 gap-px border-t border-line bg-line lg:grid-cols-4">
            {period.map((k) => <Stat key={k.label} label={k.label} value={k.value} sub={k.sub} small />)}
          </div>
          <div className="grid gap-px border-t border-line bg-line sm:grid-cols-3">
            {secondary.map((k) => <Stat key={k.label} href={k.href} label={k.label} value={k.value} sub={k.sub} small />)}
          </div>
          <div className="grid gap-px border-t border-line bg-line lg:grid-cols-2">
            <section aria-label="Andamento nel periodo" className="bg-card p-5">
              <h2 className="mb-4 text-lg font-semibold">Andamento commerciale</h2>
              <TrendChart rows={trend} mode="value" caption="Valore dei preventivi per mese" />
            </section>
            <div className="bg-card p-5">
              <h2 className="mb-4 text-lg font-semibold">Nuovi clienti</h2>
              <TrendChart rows={acquired} mode="count" caption="Nuovi clienti per mese" />
            </div>
          </div>
          <div className="border-t border-line bg-line">
            <div className="bg-card p-5">
              <h2 className="mb-3 text-lg font-semibold">Ultime operazioni</h2>
              {(events.data ?? []).length === 0 ? <p className="text-sm text-muted">Nessuna operazione registrata.</p> : (
                <ul className="text-sm">
                  {(events.data ?? []).map((e) => {
                    const href = e.entity === "quote" ? `/preventivi/${e.entity_id}` : e.entity === "task" ? `/attivita/${e.entity_id}` : e.customer_id ? `/clienti/${e.customer_id}` : undefined;
                    return (
                      <li key={e.id as number} className="flex justify-between gap-3 border-t border-line py-2 first:border-t-0">
                        {href ? <Link className="truncate hover:underline" href={href}>{e.summary as string}</Link> : <span className="truncate">{e.summary as string}</span>}
                        <span className="shrink-0 text-xs text-muted">{new Date(e.created_at as string).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </Panel>
      </details>

    </>
  );
}

/** Riga di elenco: nessun riquadro, solo divisore sottile e un leggero evidenziatore al passaggio. */
const ROW = "nx-t -mx-5 flex items-center justify-between gap-3 border-t border-line px-5 py-2.5 text-sm first:border-t-0 hover:bg-subtle";
function Panel({ children }: { children: React.ReactNode }) {
  return <Card className="overflow-hidden rounded-xl p-0">{children}</Card>;
}
function PanelHead({ title, href, link }: { title: string; href: string; link: string }) {
  return <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="text-lg font-semibold">{title}</h2><Link className="text-sm font-medium text-link hover:underline" href={href}>{link}</Link></div>;
}
function ColHead({ title, href, link }: { title: string; href: string; link: string }) {
  return <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-semibold">{title}</h2><Link className="inline-flex items-center text-sm font-medium text-link hover:underline" href={href}>{link}<ChevronRight className="size-4" /></Link></div>;
}
function SubHead({ title, href, link, hint }: { title: string; href?: string; link?: string; hint?: string }) {
  return (
    <div className="mb-1 mt-5 flex items-baseline justify-between gap-2 border-t border-line pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{title}</h3>
      {href && link ? <Link className="text-xs font-medium text-link hover:underline" href={href}>{link}</Link> : hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  );
}
function Stat({ href, label, value, sub, testid, valueClass, small }: { href?: string; label: string; value: string | number; sub?: string; testid?: string; valueClass?: string; small?: boolean }) {
  const body = (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p data-testid={testid} className={`mt-1.5 font-bold leading-none tabular-nums ${small ? "text-xl" : "text-[1.75rem] sm:text-[2.25rem]"} ${valueClass ?? ""}`}>{value}</p>
      {sub && <p className="mt-1.5 text-xs text-muted">{sub}</p>}
    </>
  );
  return href ? <Link href={href} className="nx-t block bg-card px-5 py-4 hover:bg-subtle">{body}</Link> : <div className="bg-card px-5 py-4">{body}</div>;
}

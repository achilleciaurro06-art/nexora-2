import Link from "next/link";
import { requireContext } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";
import { can } from "@/server/auth/permissions";
import { isUuid } from "@/lib/ids";
import { ANALYZABLE_MIMES, CATEGORY_FILTERS, documentCategory, documentLabel, mimesForCategory } from "@/lib/documents";
import { listCustomers } from "@/modules/clienti/repository";
import { deleteDocumentAction } from "@/modules/documenti/actions";
import { AnalyzeForm, LearnForm } from "@/modules/documenti/ui/analyze-form";
import { UploadForm } from "@/modules/documenti/ui/upload-form";
import { SuggestionList, type SuggestionRow } from "@/modules/copilot/ui/suggestion-list";
import { Card, PageHeader, Table } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusChip, type Tone } from "@/components/ui/status-chip";
import { FileText, FileSpreadsheet, FileImage, File as FileIcon, type LucideIcon } from "lucide-react";
import { MobileCollapse } from "@/components/ui/mobile-collapse";

export const metadata = { title: "Documenti" };
export const maxDuration = 60;

/** Colore dello stato di analisi: in corso = indaco, analizzato = blu oceano, non riuscita = rosso; nessuna analisi = nessun chip. */
const ANALYSIS_TONE: Record<string, Tone | undefined> = { pending: "progress", done: "success", failed: "danger" };
const ANALYSIS = { none: "—", pending: "In corso", done: "Analizzato", failed: "Non riuscita" } as const;

/** Colore guida per tipo di file (RGB per .nx-tile): PDF rosa, Word azzurro, Excel menta, immagini viola, altro grigio. */
const FILE_LOOK: Record<string, { icon: LucideIcon; tint: string }> = {
  pdf: { icon: FileText, tint: "240,120,134" }, word: { icon: FileText, tint: "114,201,245" }, excel: { icon: FileSpreadsheet, tint: "85,214,176" },
  image: { icon: FileImage, tint: "167,139,250" }, other: { icon: FileIcon, tint: "160,165,180" },
};
const CAT_DOT: Record<string, string> = { all: "bg-foreground/60", pdf: "bg-danger", word: "bg-sky", excel: "bg-success", image: "bg-violet", other: "bg-muted" };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; tipo?: string; cliente?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireContext();
  const db = await createClient();
  const orgId = ctx.org.organizationId;
  const customerFilter = isUuid(sp.cliente) ? sp.cliente : undefined;
  const mimes = mimesForCategory(sp.tipo ?? "all");
  const term = (sp.q ?? "").replace(/[%_,()]/g, " ").trim().slice(0, 80);

  let q = db.from("documents").select("id, name, mime_type, analysis_status, size_bytes, created_at, customer_id, description, customers(name)")
    .eq("organization_id", orgId).is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
  if (mimes) q = q.in("mime_type", mimes);
  if (customerFilter) q = q.eq("customer_id", customerFilter);
  if (term) q = q.or(`name.ilike.%${term}%,description.ilike.%${term}%`);

  const [{ data: docs }, customers, { data: drafts }] = await Promise.all([
    q, listCustomers(db, orgId),
    db.from("ai_suggestions").select("id, kind, payload").eq("organization_id", orgId).eq("status", "pending").eq("kind", "quote_draft").order("created_at", { ascending: false }).limit(10),
  ]);
  // conoscenza aziendale già ricavata (colonna aggiunta dalla migrazione document_knowledge: se manca, la pagina funziona lo stesso)
  const { data: learnedRows } = await db.from("documents").select("id").eq("organization_id", orgId).not("knowledge", "is", null).is("deleted_at", null);
  const learned = new Set((learnedRows ?? []).map((r) => r.id as string));
  const canWrite = can(ctx.org.role, "data:write");
  const canAnalyze = can(ctx.org.role, "ai:use") && canWrite;
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: sp.q, tipo: sp.tipo, cliente: sp.cliente, ...over };
    for (const [k, v] of Object.entries(merged)) if (v && v !== "all") p.set(k, v);
    return `/documenti${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Documenti" />
      {canWrite && <Card className="mb-4"><UploadForm customers={customers.map((c) => ({ id: c.id, name: c.name }))} defaultCustomerId={customerFilter} /></Card>}

      <MobileCollapse><form className="mb-3 grid gap-2 sm:grid-cols-[2fr_1fr_auto]" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Cerca per nome o descrizione…" aria-label="Cerca documenti" />
        <Select name="cliente" defaultValue={customerFilter ?? ""} aria-label="Filtra per cliente">
          <option value="">Tutti i clienti</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <input type="hidden" name="tipo" value={sp.tipo ?? ""} />
        <Button variant="outline">Cerca</Button>
      </form></MobileCollapse>
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Tipologia">
        {CATEGORY_FILTERS.map((c) => (
          <Link key={c.key} href={href({ tipo: c.key })} aria-current={(sp.tipo ?? "all") === c.key ? "true" : undefined}
            className={buttonVariants({ variant: (sp.tipo ?? "all") === c.key ? "default" : "outline", size: "sm" })}><span className={`mr-1.5 inline-block size-1.5 rounded-full ${CAT_DOT[c.key] ?? "bg-muted"}`} aria-hidden />{c.label}</Link>
        ))}
      </nav>

      <Table>
        <thead><tr><th>Documento</th><th>Analisi AI</th><th className="hidden md:table-cell" /></tr></thead>
        <tbody>
          {(docs ?? []).length === 0 && <tr><td colSpan={3} className="text-muted">Nessun documento{term || mimes || customerFilter ? " con questi filtri" : ""}.</td></tr>}
          {(docs ?? []).map((d) => {
            const c = Array.isArray(d.customers) ? d.customers[0] : d.customers;
            const mime = d.mime_type as string;
            const look = FILE_LOOK[documentCategory(mime)] ?? FILE_LOOK.other!;
            const viewable = mime === "application/pdf" || mime.startsWith("image/");
            return (
              <tr key={d.id as string}>
                <td className="min-w-48"><div className="flex items-start gap-3"><span className="nx-tile mt-0.5 size-9" style={{ "--tint": look.tint } as React.CSSProperties}><look.icon className="size-4.5" aria-hidden /></span><div className="min-w-0"><Link className="font-medium text-link hover:underline" href={`/documenti/${d.id}`}>{d.name as string}</Link><p className="mt-0.5 text-sm text-muted">{documentLabel(mime)} · {(d.size_bytes as number) < 1_048_576 ? `${Math.max(1, Math.round((d.size_bytes as number) / 1024))} KB` : `${((d.size_bytes as number) / 1_048_576).toFixed(1)} MB`} · {new Date(d.created_at as string).toLocaleDateString("it-IT")}{c && <> · <Link className="hover:underline" href={`/clienti/${d.customer_id}`}>{(c as { name: string }).name}</Link></>}</p><span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs md:hidden">
                    {viewable && <Link className="text-link hover:underline" href={`/documenti/${d.id}/download?inline=1`} prefetch={false} target="_blank">Visualizza</Link>}
                    <Link className="text-link hover:underline" href={`/documenti/${d.id}/download`} prefetch={false}>Scarica</Link>
                    {can(ctx.org.role, "data:delete") && <form action={deleteDocumentAction.bind(null, d.id as string)} className="inline"><button className="text-danger hover:underline">Elimina</button></form>}
                  </span></div></div>
                </td>
                <td>
                  {ANALYSIS_TONE[d.analysis_status as string] && <StatusChip tone={ANALYSIS_TONE[d.analysis_status as string]!} className="mb-1">{ANALYSIS[d.analysis_status as keyof typeof ANALYSIS]}</StatusChip>}
                  {canAnalyze && ANALYZABLE_MIMES.has(mime)
                    ? <AnalyzeForm documentId={d.id as string} label={d.analysis_status === "done" ? "Rianalizza" : d.analysis_status === "failed" ? "Riprova" : "Analizza con AI"} />
                    : !ANALYSIS_TONE[d.analysis_status as string] && <span className="text-muted">—</span>}
                  {canAnalyze && ANALYZABLE_MIMES.has(mime) && <div className="mt-2"><LearnForm documentId={d.id as string} learned={learned.has(d.id as string)} /></div>}
                </td>
                <td className="hidden whitespace-nowrap text-right md:table-cell">
                  {viewable && <Link className="mr-2 text-sm text-link hover:underline" href={`/documenti/${d.id}/download?inline=1`} prefetch={false} target="_blank">Visualizza</Link>}
                  <Link className="mr-2 text-sm text-link hover:underline" href={`/documenti/${d.id}/download`} prefetch={false}>Scarica</Link>
                  {can(ctx.org.role, "data:delete") && <form action={deleteDocumentAction.bind(null, d.id as string)} className="inline"><Button size="sm" variant="ghost">Elimina</Button></form>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>

      {(drafts ?? []).length > 0 && (
        <>
          <h2 className="mb-2 mt-8 font-medium">Bozze di preventivo da rivedere</h2>
          <Card><SuggestionList suggestions={(drafts ?? []) as SuggestionRow[]} canDecide={canWrite} /></Card>
        </>
      )}
    </>
  );
}

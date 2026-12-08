"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, ListChecks, MessageSquareText, Reply, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { StatusChip, type Tone } from "@/components/ui/status-chip";
import { Label, Textarea } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";
import { analyzeEmailAction } from "../actions";

const URGENCY_TONE: Record<string, Tone> = { alta: "danger", normale: "info", bassa: "success" };
const Tile = ({ tint, children }: { tint: string; children: React.ReactNode }) => <span className="nx-tile size-9" style={{ "--tint": tint } as React.CSSProperties}>{children}</span>;
const Panel = ({ tint, className = "", ...p }: { tint: "violet" | "sky" | "mint" | "amber" | "rose" } & React.HTMLAttributes<HTMLDivElement>) => <div className={`nx-soft nx-tint-${tint} p-5 ${className}`} {...p} />;

export function EmailAnalyzer() {
  const { state, pending, onSubmit } = useFormAction(analyzeEmailAction);
  const [copied, setCopied] = useState(false);
  const a = state?.ok ? state.data : undefined;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel tint="violet">
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="flex items-center gap-3"><Tile tint="167,139,250"><MessageSquareText className="size-4.5" /></Tile><Label htmlFor="email-text" className="!text-lg !font-medium">Incolla la conversazione</Label></div>
          <Textarea id="email-text" name="text" rows={12} className="!min-h-64 text-base" placeholder="Incolla qui l'email o il messaggio del cliente…" />
          <div>
            <Label htmlFor="email-file">Oppure carica un&apos;email esportata (.eml, .txt)</Label>
            <input id="email-file" name="file" type="file" accept=".eml,.txt,text/plain,message/rfc822" className="block w-full text-base" />
          </div>
          {state && !state.ok && <Alert>{state.error}</Alert>}
          <div><Button size="lg" disabled={pending} data-testid="analyze-email"><Sparkles className="size-5" />{pending ? "Analizzo…" : "Analizza con AI"}</Button></div>
        </form>
      </Panel>
      <div className="space-y-4" data-testid="email-result">
        {!a && <Panel tint="sky"><div className="flex items-center gap-3"><Tile tint="114,201,245"><Sparkles className="size-4.5" /></Tile><p className="text-base text-muted">Il risultato comparirà qui: chi ha scritto, cosa chiede e una bozza di risposta.</p></div></Panel>}
        {a && (
          <>
            <Panel tint="violet">
              <div className="flex items-center gap-3"><Tile tint="167,139,250"><UserRound className="size-4.5" /></Tile><h2>Cosa chiede il cliente</h2></div>
              <p className="mt-3 text-lg">{a.summary}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-base text-muted">Intento: {a.intent} <StatusChip tone={URGENCY_TONE[a.urgency] ?? "info"} round>Urgenza {a.urgency}</StatusChip></p>
              <p className="mt-3 text-base" data-testid="matched-customer">
                {a.customer ? <>Cliente: <Link className="font-semibold text-link hover:underline" href={`/clienti/${a.customer.id}`}>{a.customer.name}</Link></>
                  : <>Cliente non trovato{a.company || a.sender_name ? ` (${a.company || a.sender_name})` : ""}. <Link className="font-semibold text-link hover:underline" href="/clienti/nuovo">Crea cliente</Link></>}
              </p>
            </Panel>
            <Panel tint="sky">
              <div className="flex items-center gap-3"><Tile tint="114,201,245"><Reply className="size-4.5" /></Tile><h2>Bozza di risposta</h2></div>
              {a.reply_subject && <p className="mt-3 text-base font-medium">{a.reply_subject}</p>}
              <pre className="mt-2 whitespace-pre-wrap font-sans text-base" data-testid="reply-body">{a.reply_body}</pre>
              <Button type="button" variant="outline" className="mt-3" onClick={() => { void navigator.clipboard?.writeText(`${a.reply_subject ? `${a.reply_subject}\n\n` : ""}${a.reply_body}`).then(() => setCopied(true)); }}><Copy className="size-4" />{copied ? "Copiata" : "Copia la risposta"}</Button>
              <p className="mt-2 text-sm text-muted">Nulla viene inviato: copia il testo e rispondi dal tuo programma di posta.</p>
            </Panel>
            {a.next_steps.length > 0 && <Panel tint="mint"><div className="flex items-center gap-3"><Tile tint="85,214,176"><ListChecks className="size-4.5" /></Tile><h2>Prossimi passi</h2></div><ul className="mt-3 list-disc space-y-1 pl-5 text-base marker:text-success">{a.next_steps.map((s) => <li key={s}>{s}</li>)}</ul></Panel>}
          </>
        )}
      </div>
    </div>
  );
}

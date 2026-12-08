"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Alert } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";
import { analyzeEmailAction } from "../actions";

export function EmailAnalyzer() {
  const { state, pending, onSubmit } = useFormAction(analyzeEmailAction);
  const [copied, setCopied] = useState(false);
  const a = state?.ok ? state.data : undefined;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <form onSubmit={onSubmit} className="grid gap-4">
          <Label htmlFor="email-text" className="!text-lg !font-semibold">Incolla la conversazione</Label>
          <Textarea id="email-text" name="text" rows={12} className="!min-h-64 text-base" placeholder="Incolla qui l'email o il messaggio del cliente…" />
          <div>
            <Label htmlFor="email-file">Oppure carica un&apos;email esportata (.eml, .txt)</Label>
            <input id="email-file" name="file" type="file" accept=".eml,.txt,text/plain,message/rfc822" className="block w-full text-base" />
          </div>
          {state && !state.ok && <Alert>{state.error}</Alert>}
          <div><Button size="lg" disabled={pending} data-testid="analyze-email"><Sparkles className="size-5" />{pending ? "Analizzo…" : "Analizza con AI"}</Button></div>
        </form>
      </Card>
      <div className="space-y-4" data-testid="email-result">
        {!a && <Card><p className="text-lg text-muted">Il risultato comparirà qui: chi ha scritto, cosa chiede e una bozza di risposta.</p></Card>}
        {a && (
          <>
            <Card>
              <h2>Cosa chiede il cliente</h2>
              <p className="mt-2 text-lg">{a.summary}</p>
              <p className="mt-2 text-base text-muted">Intento: {a.intent} · Urgenza: {a.urgency}</p>
              <p className="mt-3 text-base" data-testid="matched-customer">
                {a.customer ? <>Cliente: <Link className="font-semibold text-link hover:underline" href={`/clienti/${a.customer.id}`}>{a.customer.name}</Link></>
                  : <>Cliente non trovato{a.company || a.sender_name ? ` (${a.company || a.sender_name})` : ""}. <Link className="font-semibold text-link hover:underline" href="/clienti/nuovo">Crea cliente</Link></>}
              </p>
            </Card>
            <Card>
              <h2>Bozza di risposta</h2>
              {a.reply_subject && <p className="mt-2 text-base font-semibold">{a.reply_subject}</p>}
              <pre className="mt-2 whitespace-pre-wrap font-sans text-base" data-testid="reply-body">{a.reply_body}</pre>
              <Button type="button" variant="outline" className="mt-3" onClick={() => { void navigator.clipboard?.writeText(`${a.reply_subject ? `${a.reply_subject}\n\n` : ""}${a.reply_body}`).then(() => setCopied(true)); }}><Copy className="size-4" />{copied ? "Copiata" : "Copia la risposta"}</Button>
              <p className="mt-2 text-sm text-muted">Nulla viene inviato: copia il testo e rispondi dal tuo programma di posta.</p>
            </Card>
            {a.next_steps.length > 0 && <Card><h2>Prossimi passi</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-base">{a.next_steps.map((s) => <li key={s}>{s}</li>)}</ul></Card>}
          </>
        )}
      </div>
    </div>
  );
}

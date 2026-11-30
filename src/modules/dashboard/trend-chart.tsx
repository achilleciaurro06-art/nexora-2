"use client";

import { useId, useState } from "react";
import { formatEur } from "@/lib/money";

type Row = { key: string; label: string; valueCents?: number; acceptedCents?: number; count: number };

/**
 * Grafico ad area con linee sfumate, riempimento graduale, tooltip e animazione d'ingresso (una sola volta).
 * `value`: valore dei preventivi (blu→viola) con la quota accettata (verde); `count`: numero per mese (ciano→viola).
 * I numeri restano disponibili anche in una tabella equivalente per screen reader.
 */
const W = 1000, H = 220, PT = 18, PB = 6, PX = 40;

function smooth(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0]!.x} ${pts[0]!.y}`;
  let d = `M${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x} ${p2.y}`;
  }
  return d;
}

export function TrendChart({ rows, mode, caption }: { rows: Row[]; mode: "value" | "count"; caption: string }) {
  const uid = useId().replace(/:/g, "");
  const [active, setActive] = useState<number | null>(null);
  const val = (r: Row) => (mode === "value" ? (r.valueCents ?? 0) : r.count);
  const acc = (r: Row) => r.acceptedCents ?? 0;
  const max = Math.max(1, ...rows.map(val));
  const n = rows.length;
  const xAt = (i: number) => (n === 1 ? W / 2 : PX + (i * (W - 2 * PX)) / (n - 1));
  const yAt = (v: number) => H - PB - (v / max) * (H - PT - PB);
  const a = rows.map((r, i) => ({ x: xAt(i), y: yAt(val(r)) }));
  const b = rows.map((r, i) => ({ x: xAt(i), y: yAt(acc(r)) }));
  const base = H - PB;
  const area = (pts: { x: number; y: number }[]) => (pts.length ? `${smooth(pts)} L${pts[pts.length - 1]!.x} ${base} L${pts[0]!.x} ${base} Z` : "");
  const fmt = (v: number) => (mode === "value" ? formatEur(v) : String(v));
  const pct = (x: number) => `${(x / W) * 100}%`;
  const tip = active === null ? null : rows[active]!;
  const tipX = active === null ? 0 : (xAt(active) / W) * 100;

  return (
    <figure>
      <figcaption className="mb-3 text-sm font-semibold text-foreground/75">{caption}</figcaption>
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-52 w-full overflow-visible" role="img" aria-label={caption}>
          <defs>
            <linearGradient id={`${uid}-la`} x1="0" x2="1" y1="0" y2="0">
              {mode === "value" ? <><stop offset="0" stopColor="#3aa0ff" /><stop offset="0.55" stopColor="#4d58e6" /><stop offset="1" stopColor="#8a5cf2" /></> : <><stop offset="0" stopColor="#3fd2e4" /><stop offset="0.5" stopColor="#2878eb" /><stop offset="1" stopColor="#8a5cf2" /></>}
            </linearGradient>
            <linearGradient id={`${uid}-fa`} x1="0" x2="0" y1="0" y2="1">
              {mode === "value" ? <><stop offset="0" stopColor="#4d58e6" stopOpacity="0.38" /><stop offset="1" stopColor="#4d58e6" stopOpacity="0" /></> : <><stop offset="0" stopColor="#6936df" stopOpacity="0.36" /><stop offset="1" stopColor="#08a5b9" stopOpacity="0" /></>}
            </linearGradient>
            <linearGradient id={`${uid}-lb`} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#0f7d5a" /><stop offset="1" stopColor="#2fc08f" /></linearGradient>
            <linearGradient id={`${uid}-fb`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#159b70" stopOpacity="0.42" /><stop offset="1" stopColor="#159b70" stopOpacity="0" /></linearGradient>
          </defs>
          {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2={W} y1={PT + (i * (H - PT - PB)) / 3} y2={PT + (i * (H - PT - PB)) / 3} stroke="#c9cfe6" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />)}
          <path d={area(a)} fill={`url(#${uid}-fa)`} className="nx-fade-in" />
          <path d={smooth(a)} fill="none" stroke={`url(#${uid}-la)`} strokeWidth="3.2" strokeLinecap="round" pathLength={1} className="nx-draw" style={{ filter: mode === "value" ? "drop-shadow(0 0 5px rgba(63,120,235,0.55))" : "drop-shadow(0 0 5px rgba(8,165,185,0.55))" }} vectorEffect="non-scaling-stroke" />
          {mode === "value" && <>
            <path d={area(b)} fill={`url(#${uid}-fb)`} className="nx-fade-in" />
            <path d={smooth(b)} fill="none" stroke={`url(#${uid}-lb)`} strokeWidth="3" strokeLinecap="round" pathLength={1} className="nx-draw" style={{ animationDelay: "250ms", filter: "drop-shadow(0 0 5px rgba(21,155,112,0.5))" }} vectorEffect="non-scaling-stroke" />
          </>}
          {active !== null && <line x1={xAt(active)} x2={xAt(active)} y1={PT - 6} y2={base} stroke="#6936df" strokeOpacity="0.45" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />}
        </svg>
        {/* punto luminoso sull'ultimo valore: indica dove si è arrivati */}
        {n > 0 && active === null && <span aria-hidden className="nx-fade-in pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_2px_#6936df,0_0_12px_4px_rgba(138,92,242,0.55)]" style={{ left: pct(xAt(n - 1)), top: `${(yAt(val(rows[n - 1]!)) / H) * 100}%` }} />}
        {/* punti attivi e tooltip (HTML, così il testo non si deforma) */}
        {active !== null && (
          <>
            <span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary shadow" style={{ left: pct(xAt(active)), top: `${(yAt(val(rows[active]!)) / H) * 100}%` }} />
            {mode === "value" && <span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-success shadow" style={{ left: pct(xAt(active)), top: `${(yAt(acc(rows[active]!)) / H) * 100}%` }} />}
            <div role="status" className="pointer-events-none absolute z-10 min-w-36 rounded-md border border-white/15 bg-carbon px-3 py-2 text-xs text-white shadow-[0_8px_22px_rgba(16,12,46,0.35)]"
              style={{ left: `${Math.min(86, Math.max(14, tipX))}%`, top: 0, transform: "translate(-50%, -8%)" }}>
              <p className="mb-1 font-bold capitalize">{tip!.label}</p>
              <p className="flex items-center justify-between gap-4"><span className="inline-flex items-center gap-1.5"><span className="inline-block size-2 rounded-full bg-sky" />{mode === "value" ? "Valore" : "Nuovi clienti"}</span><b className="tabular-nums">{fmt(val(tip!))}</b></p>
              {mode === "value" && <p className="flex items-center justify-between gap-4"><span className="inline-flex items-center gap-1.5"><span className="inline-block size-2 rounded-full bg-success" />Accettati</span><b className="tabular-nums">{formatEur(acc(tip!))}</b></p>}
            </div>
          </>
        )}
        {/* colonne di interazione (mouse e tocco) */}
        <div className="absolute inset-0 flex">
          {rows.map((r, i) => <div key={r.key} className="h-full flex-1" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />)}
        </div>
        {/* etichette dei mesi */}
        <div className="relative mt-1 h-5">
          {rows.map((r, i) => <span key={r.key} className={`absolute -translate-x-1/2 text-[11px] font-medium text-muted ${n > 8 && i % 2 ? "hidden sm:block" : ""} ${active === i ? "font-bold text-foreground" : ""}`} style={{ left: pct(xAt(i)) }}>{r.label}</span>)}
        </div>
      </div>
      {mode === "value" && (
        <p className="mt-2 flex gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded-full bg-gradient-to-r from-blue to-primary" />Valore preventivi</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded-full bg-gradient-to-r from-success-strong to-[#2fc08f]" />di cui accettati</span>
        </p>
      )}
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead><tr><th>Mese</th><th>{mode === "value" ? "Valore" : "Numero"}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key}><td>{r.label}</td><td>{mode === "value" ? formatEur(r.valueCents) : r.count}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

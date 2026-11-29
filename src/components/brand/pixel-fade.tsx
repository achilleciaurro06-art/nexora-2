import { cn } from "@/lib/utils";

/**
 * Firma visiva NEXORA: piccoli quadrati («pixel») che si dissolvono verso un lato. Decorativa (aria-hidden), deterministica
 * (nessun layout shift) e leggera: un solo SVG statico. Da usare con parsimonia (header, card in evidenza, Copilot AI, stati vuoti).
 * `side`: da quale lato i pixel sono più fitti (poi sfumano). `tone`: colore dei pixel.
 */
const COLS = 18, ROWS = 6;
const CELLS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const c = i % COLS, r = Math.floor(i / COLS);
  // pseudo-casuale deterministico: densità decrescente dal bordo verso l'interno
  const h = ((c * 73856093) ^ (r * 19349663) ^ 0x9e3779b1) >>> 0;
  const rnd = (h % 1000) / 1000;
  const fade = 1 - c / COLS;
  return { c, r, on: rnd < 0.18 + fade * 0.62, o: 0.15 + fade * 0.7 * (0.4 + rnd * 0.6) };
}).filter((x) => x.on);

const TONE = { violet: "#b79bff", cyan: "#7fe6f7", white: "#ffffff" } as const;

export function PixelFade({ side = "right", tone = "violet", size = 9, className }: { side?: "left" | "right"; tone?: keyof typeof TONE; size?: number; className?: string }) {
  const w = COLS * size, h = ROWS * size, gap = Math.max(1, Math.round(size * 0.22));
  return (
    <svg aria-hidden width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2", side === "right" ? "right-0" : "left-0", className)}>
      <g fill={TONE[tone]} transform={side === "right" ? `translate(${w} 0) scale(-1 1)` : undefined}>
        {CELLS.map((p) => <rect key={`${p.c}-${p.r}`} x={p.c * size} y={p.r * size} width={size - gap} height={size - gap} rx="1" opacity={p.o.toFixed(2)} />)}
      </g>
    </svg>
  );
}

import * as React from "react";
import { cn } from "@/lib/utils";
import { ModuleChip } from "@/components/layout/module-chip";
import { PixelFade } from "@/components/brand/pixel-fade";

/** Superfici alternate: «plain» bianca; le altre sono tonalità leggere per distinguere le aree (non per decorare). */
const CARD_TONE = {
  plain: "border-edge bg-card shadow-card",
  blue: "border-link bg-link text-white",
  violet: "border-primary bg-primary text-white",
  amber: "border-warning bg-warning text-on-accent",
  green: "border-success-strong bg-success-strong text-on-accent",
  red: "border-danger bg-danger text-on-accent",
  slate: "border-carbon-2 bg-carbon-2 text-white",
} as const;
export function Card({ className, tone = "plain", ...props }: React.HTMLAttributes<HTMLDivElement> & { tone?: keyof typeof CARD_TONE }) {
  return <div data-tone={tone} className={cn("nx-card rounded-lg border p-5 shadow-card", CARD_TONE[tone], className)} {...props} />;
}
export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-sm border border-input bg-chip px-2 py-0.5 text-xs font-semibold text-foreground", className)} {...props} />;
}
/** `description` = spiegazione secondaria (solo tooltip); `subtitle` = informazione del record, sempre visibile. */
export function PageHeader({ title, description, subtitle, actions }: { title: string; description?: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3.5">
        <ModuleChip />
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-[2.25rem]">{title}{description ? <span title={description} aria-label={description} role="img" className="ml-2 inline-flex size-5 translate-y-[-0.25rem] cursor-help items-center justify-center rounded-full border border-input align-middle text-xs font-semibold text-muted">i</span> : null}</h1>
          <span aria-hidden className="mt-1 block h-[3px] w-14 rounded-full bg-gradient-to-r from-primary via-blue to-cyan" />
          {subtitle ? <p className="mt-1.5 max-w-3xl text-base text-muted">{subtitle}</p> : null}
        </div>
      </div>
      {actions}
    </div>
  );
}
export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card [.nx-card_&]:rounded-none [.nx-card_&]:border-0 [.nx-card_&]:bg-transparent [.nx-card_&]:shadow-none">
      <table
        className={cn(
          "w-full text-left text-sm [&_td]:px-2.5 [&_td]:py-3 [&_th]:px-2.5 [&_th]:py-2.5 md:[&_td]:px-4 md:[&_th]:px-4 [&_th]:text-xs [&_th]:font-bold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-white [&_thead]:bg-head [&_tbody_tr]:nx-t [&_tbody_tr:nth-child(even)]:bg-subtle/70 [&_tbody_tr:hover]:bg-[#e6e2fa] [&_tr]:border-b [&_tr]:border-line last:[&_tr]:border-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}
const ALERT = {
  error: "border-danger bg-danger text-on-accent",                               // errori reali
  success: "border-success-strong bg-success-strong text-on-accent",             // operazione riuscita
  warning: "border-warning bg-warning text-on-accent",                           // attenzione / verifica (indaco)
  info: "border-sky bg-sky text-on-accent",                                   // informazione (azzurro)
} as const;
export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "warning" | "info"; children: React.ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={cn("rounded-md border px-3 py-2 text-sm", ALERT[kind])}>
      {children}
    </p>
  );
}

/** Stato vuoto: icona, spiegazione breve e un'azione suggerita (nessun contenuto AI superfluo). */
export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-10 text-center">
      <PixelFade side="right" tone="violet" size={8} className="opacity-60 [mask-image:linear-gradient(to_left,black,transparent)]" />
      <PixelFade side="left" tone="violet" size={8} className="opacity-40 [mask-image:linear-gradient(to_right,black,transparent)]" />
      {icon && <span className="nx-grad-brand relative mb-1 inline-flex size-12 items-center justify-center rounded-lg text-white shadow-[0_4px_14px_rgba(122,48,242,0.4)]">{icon}</span>}
      <p className="relative text-lg font-bold">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Scheletro di caricamento: da usare solo durante caricamenti effettivi. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("nx-skeleton rounded-md", className)} />;
}

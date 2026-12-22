import * as React from "react";
import { cn } from "@/lib/utils";

/** Superfici alternate: «plain» bianca; le altre sono tonalità leggere per distinguere le aree (non per decorare). */
const CARD_TONE = {
  plain: "border-border bg-black",
  blue: "border-border bg-[#0a0a0a]",
  violet: "border-border bg-[#0a0a0a]",
  amber: "border-warning/40 bg-[#0a0a0a]",
  green: "border-success/40 bg-[#0a0a0a]",
  red: "border-danger/40 bg-[#0a0a0a]",
  slate: "border-border bg-[#111]",
} as const;
export function Card({ className, tone = "plain", ...props }: React.HTMLAttributes<HTMLDivElement> & { tone?: keyof typeof CARD_TONE }) {
  return <div data-tone={tone} className={cn("nx-card rounded-xl border p-5", CARD_TONE[tone], className)} {...props} />;
}
export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-md border border-border bg-chip px-2 py-0.5 text-[0.8125rem] font-medium text-foreground", className)} {...props} />;
}
/** `description` = spiegazione secondaria (solo tooltip); `subtitle` = informazione del record, sempre visibile. */
export function PageHeader({ title, description, subtitle, actions }: { title: string; description?: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3.5">
                <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground md:text-[2rem]">{title}{description ? <span title={description} aria-label={description} role="img" className="ml-2 inline-flex size-5 translate-y-[-0.25rem] cursor-help items-center justify-center rounded-full border border-input align-middle text-xs font-semibold text-muted">i</span> : null}</h1>
          {subtitle ? <p className="mt-1.5 max-w-3xl text-base text-muted">{subtitle}</p> : null}
        </div>
      </div>
      {actions}
    </div>
  );
}
export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="nx-soft overflow-x-auto rounded-xl">
      <table
        className={cn(
          "w-full text-left text-sm [&_td]:px-2.5 [&_td]:py-3.5 [&_th]:px-2.5 [&_th]:py-3 md:[&_td]:px-4 md:[&_th]:px-4 [&_th]:text-[0.8125rem] [&_th]:font-medium [&_th]:text-muted [&_thead]:border-b [&_thead]:border-line [&_tbody_tr]:nx-t [&_tbody_tr:hover]:bg-white/[0.03] [&_tr]:border-b [&_tr]:border-line last:[&_tr]:border-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}
const ALERT = {
  error: "border-danger/40 bg-danger/10 text-danger",
  success: "border-success/40 bg-success/10 text-success",
  warning: "border-warning/40 bg-warning/10 text-warning",
  info: "border-border bg-white/[0.04] text-foreground",
} as const;
export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "warning" | "info"; children: React.ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={cn("rounded-lg border px-3 py-2.5 text-sm", ALERT[kind])}>
      {children}
    </p>
  );
}

/** Stato vuoto: icona, spiegazione breve e un'azione suggerita (nessun contenuto AI superfluo). */
export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-10 text-center">
      {icon && <span className="relative mb-1 inline-flex size-14 items-center justify-center rounded-2xl border border-border bg-[#0a0a0a] text-foreground">{icon}</span>}
      <p className="relative text-lg font-semibold">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Scheletro di caricamento: da usare solo durante caricamenti effettivi. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("nx-skeleton rounded-md", className)} />;
}

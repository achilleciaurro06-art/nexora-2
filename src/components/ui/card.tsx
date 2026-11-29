import * as React from "react";
import { cn } from "@/lib/utils";
import { ModuleChip } from "@/components/layout/module-chip";

/** Superfici alternate: «plain» bianca; le altre sono tonalità leggere per distinguere le aree (non per decorare). */
const CARD_TONE = {
  plain: "border-border bg-card",
  blue: "border-blue bg-blue text-white",
  violet: "border-primary bg-primary text-white",
  amber: "border-warning bg-warning text-white",
  green: "border-success bg-success text-white",
  red: "border-danger bg-danger text-white",
  slate: "border-carbon-2 bg-carbon-2 text-white",
} as const;
export function Card({ className, tone = "plain", ...props }: React.HTMLAttributes<HTMLDivElement> & { tone?: keyof typeof CARD_TONE }) {
  return <div className={cn("rounded-lg border p-5 shadow-card", CARD_TONE[tone], className)} {...props} />;
}
export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-sm border border-input bg-chip px-2 py-0.5 text-xs font-semibold text-head", className)} {...props} />;
}
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3.5">
        <ModuleChip />
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{title}</h1>
          {description ? <p className="mt-0.5 max-w-3xl text-sm text-muted">{description}</p> : null}
        </div>
      </div>
      {actions}
    </div>
  );
}
export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
      <table
        className={cn(
          "w-full text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-bold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-white [&_thead]:bg-head [&_tbody_tr]:nx-t [&_tbody_tr:nth-child(even)]:bg-subtle/70 [&_tbody_tr:hover]:bg-[#d9d2fb] [&_tr]:border-b [&_tr]:border-line last:[&_tr]:border-0",
          className,
        )}
        {...props}
      />
    </div>
  );
}
const ALERT = { error: "border-danger bg-danger text-white", success: "border-success bg-success text-white" } as const;
export function Alert({ kind = "error", children }: { kind?: "error" | "success"; children: React.ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={cn("rounded-md border px-3 py-2 text-sm", ALERT[kind])}>
      {children}
    </p>
  );
}

/** Stato vuoto: icona, spiegazione breve e un'azione suggerita (nessun contenuto AI superfluo). */
export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      {icon && <span className="mb-1 inline-flex size-11 items-center justify-center rounded-lg bg-primary text-white">{icon}</span>}
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Scheletro di caricamento: da usare solo durante caricamenti effettivi. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-foreground/[0.07]", className)} />;
}

import { cn } from "@/lib/utils";

/** Contenitore dell'app: attiva il linguaggio visivo «Digital Light» (classe `nx-dl`) per sidebar e sfondo. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return <div className={cn("nx-dl min-h-dvh md:flex")}>{children}</div>;
}

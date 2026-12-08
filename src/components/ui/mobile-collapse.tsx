"use client";

import { useEffect, useRef } from "react";
import { SlidersHorizontal, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Su telefono i filtri e le ricerche si raccolgono in una riga («Filtri e ricerca») che si apre al tocco; da tablet in su
 * restano sempre visibili. Il contenuto è sempre nella pagina (anche da chiuso), quindi nulla cambia per funzioni e test.
 */
export function MobileCollapse({ title = "Filtri e ricerca", className, children }: { title?: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current && window.matchMedia("(max-width: 767px)").matches) ref.current.open = false;
  }, []);
  return (
    <details ref={ref} open className={cn("group", className)}>
      <summary className="nx-t mb-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md bg-chip text-foreground shadow-card px-3.5 text-sm font-semibold shadow-card md:hidden [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal className="size-4 text-violet-soft" aria-hidden />
        {title}
        <ChevronRight className="ml-auto size-4 text-muted transition-transform group-open:rotate-90" aria-hidden />
      </summary>
      {children}
    </details>
  );
}

/** Spiegazione secondaria: nascosta di default, si apre su richiesta (livello 3 della gerarchia visiva). */
export function Hint({ children, label = "Come funziona" }: { children: React.ReactNode; label?: string }) {
  return (
    <details className="mb-4 text-base text-muted">
      <summary className="cursor-pointer select-none text-sm font-medium text-link hover:underline">{label}</summary>
      <div className="mt-1.5 max-w-prose">{children}</div>
    </details>
  );
}

/** Dissolvenza morbida a ogni cambio di schermata (rispetta «riduci movimento»). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="nx-page">{children}</div>;
}

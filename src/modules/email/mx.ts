import "server-only";
import { resolveMx } from "node:dns/promises";

/** Server MX di un dominio (ordinati per priorità), con tempo massimo di 3 secondi: serve a riconoscere i domini aziendali ospitati su Google, Microsoft o Aruba. */
export async function lookupMx(domain: string): Promise<string[]> {
  return Promise.race([
    resolveMx(domain).then((r) => r.sort((a, b) => a.priority - b.priority).map((x) => x.exchange)),
    new Promise<string[]>((res) => setTimeout(() => res([]), 3000)),
  ]).catch(() => [] as string[]);
}

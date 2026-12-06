/**
 * Riconoscimento automatico delle impostazioni di posta dall'indirizzo email (nessun accesso alla rete qui: funzione pura).
 * Restituisce i tentativi da PROVARE davvero (la verifica reale avviene al collegamento): nulla viene salvato se nessuno funziona.
 */
export type Sec = "ssl" | "starttls";
export type Server = { host: string; port: number; security: Sec };
export type Candidate = { label: string; imap: Server; smtp: Server };
export type Detection = { oauth: "gmail" | "outlook" | null; candidates: Candidate[] };

const ssl = (host: string, port = 993): Server => ({ host, port, security: "ssl" });
const smtpSsl = (host: string): Server => ({ host, port: 465, security: "ssl" });
const smtpStart = (host: string): Server => ({ host, port: 587, security: "starttls" });

type Known = { match: RegExp; mx?: RegExp; label: string; imap: Server; smtp: Server[]; oauth?: "gmail" | "outlook" };
const KNOWN: Known[] = [
  { match: /^(gmail|googlemail)\.com$/, mx: /(^|\.)(google|googlemail)\.com$/, label: "Gmail", oauth: "gmail", imap: ssl("imap.gmail.com"), smtp: [smtpSsl("smtp.gmail.com")] },
  { match: /^(outlook|hotmail|live|msn)\.[a-z.]+$/, mx: /(^|\.)(outlook|hotmail)\.com$/, label: "Microsoft", oauth: "outlook", imap: ssl("outlook.office365.com"), smtp: [smtpStart("smtp.office365.com")] },
  { match: /^yahoo\.[a-z.]+$/, label: "Yahoo", imap: ssl("imap.mail.yahoo.com"), smtp: [smtpSsl("smtp.mail.yahoo.com")] },
  { match: /^(icloud|me|mac)\.com$/, label: "iCloud", imap: ssl("imap.mail.me.com"), smtp: [smtpStart("smtp.mail.me.com")] },
  { match: /^libero\.it$/, label: "Libero", imap: ssl("imapmail.libero.it"), smtp: [smtpSsl("smtp.libero.it")] },
  { match: /^virgilio\.it$/, label: "Virgilio", imap: ssl("in.virgilio.it"), smtp: [smtpSsl("out.virgilio.it")] },
  { match: /^tiscali\.it$/, label: "Tiscali", imap: ssl("imap.tiscali.it"), smtp: [smtpSsl("smtp.tiscali.it")] },
  { match: /^aruba\.it$/, mx: /(^|\.)aruba\.it$/, label: "Aruba", imap: ssl("imaps.aruba.it"), smtp: [smtpSsl("smtps.aruba.it")] },
];

const domainOf = (address: string) => address.trim().toLowerCase().split("@")[1] ?? "";

/** `mx` = server MX del dominio (se già risolti): permette di riconoscere i domini aziendali ospitati su Google, Microsoft o Aruba. */
export function detect(address: string, mx: string[] = []): Detection {
  const d = domainOf(address);
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)) return { oauth: null, candidates: [] };
  const mxl = mx.map((m) => m.toLowerCase().replace(/\.$/, ""));
  const hit = KNOWN.find((k) => k.match.test(d) || (k.mx && mxl.some((m) => k.mx!.test(m))));
  if (hit) return { oauth: hit.oauth ?? null, candidates: hit.smtp.map((s) => ({ label: hit.label, imap: hit.imap, smtp: s })) };
  // dominio aziendale su server proprio o di un hosting: si provano i nomi più comuni (la verifica reale scarta quelli sbagliati)
  const out: Candidate[] = [];
  for (const [i, s] of [["mail", "mail"], ["imap", "smtp"]] as const) {
    out.push({ label: `${i}.${d}`, imap: ssl(`${i}.${d}`), smtp: smtpSsl(`${s}.${d}`) }, { label: `${i}.${d}`, imap: ssl(`${i}.${d}`), smtp: smtpStart(`${s}.${d}`) });
  }
  return { oauth: null, candidates: out };
}

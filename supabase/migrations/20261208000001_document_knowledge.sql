-- Conoscenza aziendale dai documenti: sintesi e fatti ricavati dall'AI, consultabili dal Copilot.
-- Modifica solo additiva: stesse tabelle, stesse policy RLS (la colonna eredita l'isolamento per organizzazione).
alter table public.documents
  add column if not exists knowledge text check (knowledge is null or char_length(knowledge) <= 6000),
  add column if not exists knowledge_at timestamptz;

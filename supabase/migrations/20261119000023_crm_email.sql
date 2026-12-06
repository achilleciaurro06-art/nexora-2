-- Migrazione 23: CRM basato sulle email («Controllo clienti»).
-- Riusa caselle, conversazioni e messaggi esistenti (migrazione 21). Aggiunge SOLO: analisi per messaggio (idempotente),
-- stato relazione per cliente (con blocco manuale), registro dei cambi automatici, coda di verifica, impostazioni per organizzazione.
-- Le scritture automatiche passano dal server (service_role); le persone modificano solo tramite funzioni che controllano ruolo e organizzazione.

-- ============================================================ 1. impostazioni
create table public.crm_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  follow_up_days int not null default 3 check (follow_up_days between 1 and 30),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ============================================================ 2. analisi per messaggio (un messaggio = una sola analisi)
create table public.crm_message_analysis (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  account_id uuid not null,
  message_id uuid not null,
  thread_id uuid not null,
  category text not null check (category in (
    'quote_request', 'info_request', 'new_customer', 'customer_reply', 'order_confirmation', 'complaint', 'support_request',
    'commercial', 'supplier', 'collaborator', 'newsletter', 'advertising', 'spam', 'automatic', 'other')),
  confidence numeric(3, 2) not null check (confidence between 0 and 1),
  reason text not null default '' check (char_length(reason) <= 400),
  summary text not null default '' check (char_length(summary) <= 800),
  needs_reply boolean not null default false,
  urgency text not null default 'normal' check (urgency in ('low', 'normal', 'high')),
  is_quote_request boolean not null default false,
  is_confirmation boolean not null default false,
  is_quote_sent boolean not null default false,
  source text not null check (source in ('rule', 'ai', 'manual')),
  created_at timestamptz not null default now(),
  unique (message_id),
  unique (id, organization_id),
  foreign key (message_id, organization_id) references public.email_messages (id, organization_id) on delete cascade,
  foreign key (thread_id, organization_id) references public.email_threads (id, organization_id) on delete cascade,
  foreign key (account_id, organization_id) references public.email_accounts (id, organization_id) on delete cascade
);
create index crm_analysis_thread_idx on public.crm_message_analysis (organization_id, thread_id, created_at desc);

-- ============================================================ 3. relazione per cliente (una scheda unica per cliente)
create table public.crm_relationships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  customer_id uuid not null,
  account_id uuid,
  status text not null default 'to_handle' check (status in ('to_handle', 'quote_to_prepare', 'awaiting_reply', 'to_recontact', 'contacted', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  summary text not null default '' check (char_length(summary) <= 1200),
  next_action text not null default '' check (char_length(next_action) <= 400),
  last_thread_id uuid,
  last_subject text not null default '' check (char_length(last_subject) <= 998),
  last_email_at timestamptz,
  last_inbound_at timestamptz,
  last_outbound_at timestamptz,
  awaiting_since timestamptz,            -- ultimo messaggio INVIATO dall'azienda che richiede risposta (parte il conteggio dei giorni)
  quote_requested boolean not null default false,
  confirmed boolean not null default false,
  needs_verification boolean not null default false,
  manual_lock boolean not null default false,   -- stato scelto da una persona: l'AI non lo sovrascrive senza nuova verifica
  manual_set_by uuid references auth.users (id) on delete set null,
  manual_set_at timestamptz,
  status_changed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, customer_id),
  unique (id, organization_id),
  foreign key (customer_id, organization_id) references public.customers (id, organization_id) on delete cascade,
  foreign key (last_thread_id, organization_id) references public.email_threads (id, organization_id) on delete set null (last_thread_id),
  foreign key (account_id, organization_id) references public.email_accounts (id, organization_id) on delete set null (account_id)
);
create index crm_rel_board_idx on public.crm_relationships (organization_id, status, last_email_at desc);

-- ============================================================ 4. registro dei cambi di stato (automatici e manuali)
create table public.crm_status_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  customer_id uuid not null,
  from_status text,
  to_status text not null,
  origin text not null check (origin in ('auto', 'manual')),
  reason text not null default '' check (char_length(reason) <= 400),
  actor_id uuid references auth.users (id) on delete set null,
  message_id uuid,
  created_at timestamptz not null default now(),
  foreign key (customer_id, organization_id) references public.customers (id, organization_id) on delete cascade
);
create index crm_log_customer_idx on public.crm_status_log (organization_id, customer_id, created_at desc);

-- ============================================================ 5. coda di verifica (identità ambigua, classificazione incerta)
create table public.crm_review_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  account_id uuid not null,
  thread_id uuid not null,
  message_id uuid,
  kind text not null check (kind in ('identity', 'classification')),
  candidates jsonb not null default '[]'::jsonb check (jsonb_typeof(candidates) = 'array' and jsonb_array_length(candidates) <= 20),
  note text not null default '' check (char_length(note) <= 400),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (thread_id, organization_id) references public.email_threads (id, organization_id) on delete cascade,
  foreign key (account_id, organization_id) references public.email_accounts (id, organization_id) on delete cascade
);
create unique index crm_review_open_uniq on public.crm_review_items (thread_id, kind) where status = 'open';
create index crm_review_org_idx on public.crm_review_items (organization_id, status, created_at desc);

-- ============================================================ 6. RLS
alter table public.crm_settings enable row level security;
alter table public.crm_message_analysis enable row level security;
alter table public.crm_relationships enable row level security;
alter table public.crm_status_log enable row level security;
alter table public.crm_review_items enable row level security;

create policy crm_settings_select on public.crm_settings for select to authenticated using (private.is_member(organization_id));
create policy crm_analysis_select on public.crm_message_analysis for select to authenticated using (private.can_use_mailbox(account_id));
create policy crm_rel_select on public.crm_relationships for select to authenticated
  using (private.is_member(organization_id) and (account_id is null or private.can_use_mailbox(account_id)));
create policy crm_log_select on public.crm_status_log for select to authenticated using (private.is_member(organization_id));
create policy crm_review_select on public.crm_review_items for select to authenticated using (private.can_use_mailbox(account_id));

revoke insert, update, delete, truncate on public.crm_settings, public.crm_message_analysis, public.crm_relationships, public.crm_status_log, public.crm_review_items from authenticated, anon;
grant select on public.crm_settings, public.crm_message_analysis, public.crm_relationships, public.crm_status_log, public.crm_review_items to authenticated;
grant select, insert, update, delete on public.crm_settings, public.crm_message_analysis, public.crm_relationships, public.crm_status_log, public.crm_review_items to service_role;

-- ============================================================ 7. funzioni per le persone (controllano organizzazione e ruolo)
-- Cambio manuale dello stato: blocca la scheda finché una nuova verifica non la sblocca.
create function public.rpc_crm_set_status(p_customer uuid, p_status text, p_priority text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if p_status not in ('to_handle', 'quote_to_prepare', 'awaiting_reply', 'to_recontact', 'contacted', 'done') then raise exception 'Stato non valido'; end if;
  if p_priority is not null and p_priority not in ('low', 'normal', 'high') then raise exception 'Priorità non valida'; end if;
  select organization_id into v_org from public.customers where id = p_customer and deleted_at is null;
  if v_org is null or not private.has_role(v_org, array['owner', 'admin', 'member']) then raise exception 'Non autorizzato'; end if;
  insert into public.crm_relationships (organization_id, customer_id, status, priority, manual_lock, manual_set_by, manual_set_at)
    values (v_org, p_customer, p_status, coalesce(p_priority, 'normal'), true, (select auth.uid()), now())
  on conflict (organization_id, customer_id) do update set
    status = excluded.status, priority = coalesce(p_priority, public.crm_relationships.priority), manual_lock = true,
    manual_set_by = excluded.manual_set_by, manual_set_at = now(), status_changed_at = case when public.crm_relationships.status <> excluded.status then now() else public.crm_relationships.status_changed_at end,
    updated_at = now();
  insert into public.crm_status_log (organization_id, customer_id, to_status, origin, reason, actor_id)
    values (v_org, p_customer, p_status, 'manual', 'Cambio manuale', (select auth.uid()));
end $$;

-- Sblocco: l'AI torna a poter aggiornare la scheda (alla prossima email).
create function public.rpc_crm_unlock(p_customer uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.customers where id = p_customer and deleted_at is null;
  if v_org is null or not private.has_role(v_org, array['owner', 'admin', 'member']) then raise exception 'Non autorizzato'; end if;
  update public.crm_relationships set manual_lock = false, updated_at = now() where organization_id = v_org and customer_id = p_customer;
end $$;

-- Impostazione dei giorni senza risposta (solo titolare/amministratori).
create function public.rpc_crm_set_follow_up_days(p_org uuid, p_days int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_days is null or p_days < 1 or p_days > 30 then raise exception 'Giorni non validi'; end if;
  if not private.has_role(p_org, array['owner', 'admin']) then raise exception 'Non autorizzato'; end if;
  insert into public.crm_settings (organization_id, follow_up_days, updated_by) values (p_org, p_days, (select auth.uid()))
  on conflict (organization_id) do update set follow_up_days = excluded.follow_up_days, updated_by = excluded.updated_by, updated_at = now();
end $$;

-- Correzione manuale della classificazione di un messaggio: da qui l'AI non la riscrive più.
create function public.rpc_crm_set_category(p_message uuid, p_category text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if p_category not in ('quote_request','info_request','new_customer','customer_reply','order_confirmation','complaint','support_request','commercial','supplier','collaborator','newsletter','advertising','spam','automatic','other') then raise exception 'Categoria non valida'; end if;
  select organization_id into v_org from public.crm_message_analysis where message_id = p_message;
  if v_org is null or not private.has_role(v_org, array['owner', 'admin', 'member']) then raise exception 'Non autorizzato'; end if;
  update public.crm_message_analysis set category = p_category, confidence = 1, source = 'manual', reason = 'Corretto da una persona' where message_id = p_message;
end $$;

-- Chiusura di una voce della coda di verifica.
create function public.rpc_crm_resolve_review(p_item uuid, p_dismiss boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.crm_review_items where id = p_item and status = 'open';
  if v_org is null or not private.has_role(v_org, array['owner', 'admin', 'member']) then raise exception 'Non autorizzato'; end if;
  update public.crm_review_items set status = case when p_dismiss then 'dismissed' else 'resolved' end, resolved_by = (select auth.uid()), resolved_at = now() where id = p_item;
end $$;

revoke all on function public.rpc_crm_set_status(uuid, text, text), public.rpc_crm_unlock(uuid), public.rpc_crm_set_follow_up_days(uuid, int),
  public.rpc_crm_set_category(uuid, text), public.rpc_crm_resolve_review(uuid, boolean) from public, anon;
grant execute on function public.rpc_crm_set_status(uuid, text, text), public.rpc_crm_unlock(uuid), public.rpc_crm_set_follow_up_days(uuid, int),
  public.rpc_crm_set_category(uuid, text), public.rpc_crm_resolve_review(uuid, boolean) to authenticated;

-- ============================================================ 8. funzioni per il server (service_role)
-- Messaggi non ancora analizzati, dal più vecchio: mai si rianalizza ciò che ha già un'analisi.
create function public.crm_unprocessed_messages(p_org uuid, p_since timestamptz, p_limit int) returns table (id uuid)
language sql stable set search_path = '' as $$
  select m.id from public.email_messages m
  join public.email_accounts a on a.id = m.account_id and a.disconnected_at is null
  where m.organization_id = p_org and m.status in ('received', 'sent') and m.message_at >= p_since
    and not exists (select 1 from public.crm_message_analysis x where x.message_id = m.id)
  order by m.message_at asc limit least(greatest(p_limit, 1), 200);
$$;
-- Organizzazioni con caselle collegate (per l'elaborazione pianificata).
create function public.crm_orgs_with_mail() returns table (organization_id uuid)
language sql stable set search_path = '' as $$
  select distinct a.organization_id from public.email_accounts a where a.disconnected_at is null and a.status in ('connected', 'error');
$$;
revoke all on function public.crm_unprocessed_messages(uuid, timestamptz, int), public.crm_orgs_with_mail() from public, anon, authenticated;
grant execute on function public.crm_unprocessed_messages(uuid, timestamptz, int), public.crm_orgs_with_mail() to service_role;

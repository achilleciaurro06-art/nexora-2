-- Migrazione 23: CRM email — isolamento tra organizzazioni, idempotenza, blocco manuale, funzioni riservate.
\set ON_ERROR_STOP on
begin;
create schema c9; grant usage on schema c9 to public;
create function c9.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FAIL: %', p_name; end if; raise notice 'ok   - %', p_name; end $$;
create function c9.denies(p_name text, p_sql text) returns void language plpgsql as $$
begin begin execute p_sql; exception when others then raise notice 'ok   - % (%)', p_name, sqlerrm; return; end; raise exception 'FAIL (allowed): %', p_name; end $$;
grant execute on all functions in schema c9 to public;

insert into auth.users (id, email) values ('a9000000-0000-0000-0000-00000000000a', 'owner-a@a.it'), ('a9000000-0000-0000-0000-0000000000a3', 'viewer-a@a.it'), ('b9000000-0000-0000-0000-00000000000b', 'owner-b@b.it');
set local role service_role;
select public.rpc_create_activation_code('k-a', now() + interval '1 day', 1, null, null, null);
select public.rpc_create_activation_code('k-b', now() + interval '1 day', 1, null, null, null);
select public.rpc_redeem_activation_code('k-a', 'owner-a@a.it', 'Alfa', 'a9000000-0000-0000-0000-00000000000a', 'Owner A') as oa \gset
select public.rpc_redeem_activation_code('k-b', 'owner-b@b.it', 'Beta', 'b9000000-0000-0000-0000-00000000000b', 'Owner B') as ob \gset
insert into public.memberships (organization_id, user_id, role) values (:'oa', 'a9000000-0000-0000-0000-0000000000a3', 'viewer');
insert into public.customers (id, organization_id, name, email, status) values ('c9000000-0000-0000-0000-00000000000a', :'oa', 'Cliente A', 'c@a.it', 'lead'), ('c9000000-0000-0000-0000-00000000000b', :'ob', 'Cliente B', 'c@b.it', 'lead');
insert into public.email_accounts (id, organization_id, provider, address, status, visibility, created_by) values
  ('d9000000-0000-0000-0000-00000000000a', :'oa', 'imap_smtp', 'ufficio@a.it', 'connected', 'shared', 'a9000000-0000-0000-0000-00000000000a'),
  ('d9000000-0000-0000-0000-00000000000b', :'ob', 'imap_smtp', 'ufficio@b.it', 'connected', 'shared', 'b9000000-0000-0000-0000-00000000000b');
insert into public.email_threads (id, organization_id, account_id, subject) values
  ('e9000000-0000-0000-0000-00000000000a', :'oa', 'd9000000-0000-0000-0000-00000000000a', 'Richiesta'), ('e9000000-0000-0000-0000-00000000000b', :'ob', 'd9000000-0000-0000-0000-00000000000b', 'Altro');
insert into public.email_messages (id, organization_id, account_id, thread_id, direction, provider_message_id, from_address, to_addrs, subject, body_text, message_at, status) values
  ('f9000000-0000-0000-0000-00000000000a', :'oa', 'd9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-00000000000a', 'inbound', 'm1', 'c@a.it', '[]', 'Richiesta', 'Vorrei un preventivo', now() - interval '1 day', 'received'),
  ('f9000000-0000-0000-0000-00000000000b', :'ob', 'd9000000-0000-0000-0000-00000000000b', 'e9000000-0000-0000-0000-00000000000b', 'inbound', 'm2', 'c@b.it', '[]', 'Altro', 'Ciao', now() - interval '1 day', 'received');

select c9.check('messaggi non analizzati: tutti e due visibili al server', (select count(*) from public.crm_unprocessed_messages(:'oa', now() - interval '60 days', 50)) = 1);
insert into public.crm_message_analysis (organization_id, account_id, message_id, thread_id, category, confidence, source)
  values (:'oa', 'd9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-00000000000a', 'quote_request', 0.9, 'ai');
select c9.check('messaggio già analizzato: non più in coda', (select count(*) from public.crm_unprocessed_messages(:'oa', now() - interval '60 days', 50)) = 0);
select c9.denies('stesso messaggio analizzato due volte (idempotenza)', format($q$insert into public.crm_message_analysis (organization_id, account_id, message_id, thread_id, category, confidence, source) values (%L, 'd9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-00000000000a', 'other', 0.5, 'ai')$q$, :'oa'));
select c9.denies('analisi con messaggio di altra organizzazione', format($q$insert into public.crm_message_analysis (organization_id, account_id, message_id, thread_id, category, confidence, source) values (%L, 'd9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-00000000000b', 'e9000000-0000-0000-0000-00000000000a', 'other', 0.5, 'ai')$q$, :'oa'));
select c9.denies('categoria non ammessa', format($q$insert into public.crm_message_analysis (organization_id, account_id, message_id, thread_id, category, confidence, source) values (%L, 'd9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-00000000000a', 'e9000000-0000-0000-0000-00000000000a', 'inventata', 0.5, 'ai')$q$, :'oa'));
insert into public.crm_relationships (organization_id, customer_id, status) values (:'oa', 'c9000000-0000-0000-0000-00000000000a', 'quote_to_prepare'), (:'ob', 'c9000000-0000-0000-0000-00000000000b', 'to_handle');
select c9.denies('relazione con cliente di altra organizzazione', format($q$insert into public.crm_relationships (organization_id, customer_id) values (%L, 'c9000000-0000-0000-0000-00000000000b')$q$, :'oa'));
select c9.denies('una sola scheda per cliente', format($q$insert into public.crm_relationships (organization_id, customer_id) values (%L, 'c9000000-0000-0000-0000-00000000000a')$q$, :'oa'));
reset role;

-- proprietario A: vede solo le proprie schede
set local role authenticated; set local request.jwt.claim.sub = 'a9000000-0000-0000-0000-00000000000a';
select c9.check('A vede solo le proprie schede', (select count(*) from public.crm_relationships) = 1);
select c9.check('A non vede analisi di B', (select count(*) from public.crm_message_analysis where organization_id = :'ob') = 0);
select c9.denies('A non scrive direttamente sulle schede', $q$update public.crm_relationships set status = 'done'$q$);
select c9.denies('A non inserisce impostazioni direttamente', format($q$insert into public.crm_settings (organization_id, follow_up_days) values (%L, 5)$q$, :'oa'));
select public.rpc_crm_set_status('c9000000-0000-0000-0000-00000000000a', 'done');
select c9.check('cambio manuale: stato e blocco', (select status = 'done' and manual_lock from public.crm_relationships) );
select c9.check('cambio manuale registrato nel log', (select count(*) from public.crm_status_log where origin = 'manual') = 1);
select c9.denies('A non cambia lo stato di un cliente di B', $q$select public.rpc_crm_set_status('c9000000-0000-0000-0000-00000000000b', 'done')$q$);
select c9.denies('stato non valido', $q$select public.rpc_crm_set_status('c9000000-0000-0000-0000-00000000000a', 'boh')$q$);
select public.rpc_crm_unlock('c9000000-0000-0000-0000-00000000000a');
select c9.check('sblocco', (select not manual_lock from public.crm_relationships));
select public.rpc_crm_set_follow_up_days(:'oa', 5);
select c9.check('giorni senza risposta configurabili', (select follow_up_days = 5 from public.crm_settings));
select c9.denies('giorni fuori intervallo', format($q$select public.rpc_crm_set_follow_up_days(%L, 0)$q$, :'oa'));
select public.rpc_crm_set_category('f9000000-0000-0000-0000-00000000000a', 'supplier');
select c9.check('correzione manuale della categoria', (select category = 'supplier' and source = 'manual' and confidence = 1 from public.crm_message_analysis));
reset role;

-- lettore: legge ma non modifica
set local role authenticated; set local request.jwt.claim.sub = 'a9000000-0000-0000-0000-0000000000a3';
select c9.check('il lettore vede le schede', (select count(*) from public.crm_relationships) = 1);
select c9.denies('il lettore non cambia lo stato', $q$select public.rpc_crm_set_status('c9000000-0000-0000-0000-00000000000a', 'done')$q$);
select c9.denies('il lettore non cambia i giorni', format($q$select public.rpc_crm_set_follow_up_days(%L, 7)$q$, :'oa'));
reset role;

-- proprietario B: vede solo il proprio
set local role authenticated; set local request.jwt.claim.sub = 'b9000000-0000-0000-0000-00000000000b';
select c9.check('B vede solo le proprie schede', (select count(*) from public.crm_relationships) = 1 and (select organization_id = :'ob' from public.crm_relationships));
select c9.check('B non vede il log di A', (select count(*) from public.crm_status_log) = 0);
reset role;

-- casella riservata: la scheda collegata non è visibile a chi non ha accesso alla casella
set local role service_role;
update public.email_accounts set visibility = 'restricted' where id = 'd9000000-0000-0000-0000-00000000000a';
update public.crm_relationships set account_id = 'd9000000-0000-0000-0000-00000000000a' where organization_id = :'oa';
reset role;
set local role authenticated; set local request.jwt.claim.sub = 'a9000000-0000-0000-0000-0000000000a3';
select c9.check('casella riservata: il lettore non vede la scheda', (select count(*) from public.crm_relationships) = 0);
select c9.check('casella riservata: il lettore non vede le analisi', (select count(*) from public.crm_message_analysis) = 0);
reset role;
set local role authenticated;
reset request.jwt.claim.sub;
select c9.denies('anonimo/authenticated senza sessione non esegue funzioni di server', $q$select * from public.crm_orgs_with_mail()$q$);
reset role;
select 'PASSED' as result;
rollback;

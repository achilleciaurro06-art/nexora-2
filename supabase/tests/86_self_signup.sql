-- Migrazione 24: registrazione autonoma, ambienti isolati, funzione riservata al service role.
\set ON_ERROR_STOP on
begin;
create schema c10; grant usage on schema c10 to public;
create function c10.check(p_name text, p_ok boolean) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FAIL: %', p_name; end if; raise notice 'ok   - %', p_name; end $$;
create function c10.denies(p_name text, p_sql text) returns void language plpgsql as $$
begin begin execute p_sql; exception when others then raise notice 'ok   - % (%)', p_name, sqlerrm; return; end; raise exception 'FAIL (allowed): %', p_name; end $$;
grant execute on all functions in schema c10 to public;

insert into auth.users (id, email) values ('a1000000-0000-0000-0000-00000000000a', 'nuovo-a@a.it'), ('b1000000-0000-0000-0000-00000000000b', 'nuovo-b@b.it');

set local role service_role;
select public.rpc_bootstrap_organization('a1000000-0000-0000-0000-00000000000a', 'Azienda Alfa', 'Mario Rossi') as oa \gset
select public.rpc_bootstrap_organization('b1000000-0000-0000-0000-00000000000b', 'Azienda Beta', 'Anna Bianchi') as ob \gset
select c10.check('due aziende distinte', :'oa' <> :'ob');
select c10.check('l utente e titolare della sua azienda', (select role from public.memberships where user_id = 'a1000000-0000-0000-0000-00000000000a' and organization_id = :'oa') = 'owner');
select c10.check('nessuna membership incrociata', (select count(*) from public.memberships where organization_id = :'oa') = 1 and (select count(*) from public.memberships where organization_id = :'ob') = 1);
select c10.check('onboarding email in attesa', (select email_onboarding_pending from public.organizations where id = :'oa'));
select c10.check('quota AI creata', exists (select 1 from public.ai_quotas where organization_id = :'oa'));
select c10.check('profilo aggiornato', (select full_name from public.profiles where id = 'a1000000-0000-0000-0000-00000000000a') = 'Mario Rossi' and (select default_organization_id from public.profiles where id = 'a1000000-0000-0000-0000-00000000000a') = :'oa');
select c10.check('idempotente: stessa azienda, nessuna nuova', public.rpc_bootstrap_organization('a1000000-0000-0000-0000-00000000000a', 'Altro nome', 'X') = :'oa' and (select count(*) from public.organizations where name like 'Azienda%') = 2);
select c10.denies('nome troppo corto rifiutato', $$select public.rpc_bootstrap_organization(gen_random_uuid(), 'A', 'X')$$);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = 'a1000000-0000-0000-0000-00000000000a';
select c10.check('A vede solo la propria azienda', (select count(*) from public.organizations) = 1 and (select name from public.organizations) = 'Azienda Alfa');
select c10.denies('un utente non puo chiamare la funzione', $$select public.rpc_bootstrap_organization('a1000000-0000-0000-0000-00000000000a', 'Hack', 'X')$$);
reset role;
set local role anon;
select c10.denies('anon non puo chiamare la funzione', $$select public.rpc_bootstrap_organization(gen_random_uuid(), 'Hack', 'X')$$);
reset role;
select 'PASSED' as result;
rollback;

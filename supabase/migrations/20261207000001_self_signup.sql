-- Migrazione 24: registrazione autonoma. Crea l'ambiente aziendale (organizzazione isolata) per un utente appena registrato.
-- Funzione riservata al service role; idempotente; l'utente diventa titolare (owner) della SUA organizzazione e di nessun'altra.

alter table public.organizations add column email_onboarding_pending boolean not null default false;

create function private.bootstrap_organization(p_user_id uuid, p_org_name text, p_full_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_slug text;
  v_name text := btrim(coalesce(p_org_name, ''));
begin
  perform pg_advisory_xact_lock(hashtextextended('bootstrap_org:' || p_user_id::text, 0));
  -- idempotente: un utente che ha già un'azienda non ne crea un'altra
  select organization_id into v_org from public.memberships where user_id = p_user_id limit 1;
  if found then return v_org; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'invalid organization name' using errcode = 'P0001';
  end if;
  v_slug := private.slugify(v_name) || '-' || substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 6);
  insert into public.organizations (name, slug, email_onboarding_pending) values (v_name, v_slug, true) returning id into v_org;
  insert into public.memberships (organization_id, user_id, role) values (v_org, p_user_id, 'owner');
  insert into public.ai_quotas (organization_id) values (v_org);
  update public.profiles
     set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name), default_organization_id = v_org
   where id = p_user_id;
  return v_org;
end $$;
revoke all on function private.bootstrap_organization(uuid, text, text) from public, anon, authenticated;
grant execute on function private.bootstrap_organization(uuid, text, text) to service_role;

create function public.rpc_bootstrap_organization(p_user_id uuid, p_org_name text, p_full_name text) returns uuid
language sql set search_path = '' as $$ select private.bootstrap_organization(p_user_id, p_org_name, p_full_name); $$;
revoke all on function public.rpc_bootstrap_organization(uuid, text, text) from public, anon, authenticated;
grant execute on function public.rpc_bootstrap_organization(uuid, text, text) to service_role;

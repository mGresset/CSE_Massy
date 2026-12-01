-- CSE Studio V13. À exécuter après schema.sql et v9_migration.sql.
begin;

-- NULL conserve le rôle de coordination des rédacteurs V9. Une liste vide donne la lecture seule.
alter table public.cse_members add column if not exists commissions text[];
alter table public.cse_members alter column commissions set default '{}'::text[];
create table if not exists private.cse_pending (
  email text primary key,
  role text not null check (role in ('admin','editor','reviewer')),
  commissions text[]
);
revoke all on private.cse_pending from public, anon, authenticated;

create or replace function private.cse_can_write(payload jsonb)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.cse_members m where m.user_id = auth.uid() and
      (m.role = 'admin' or (m.role = 'editor' and (m.commissions is null or exists (
        select from unnest(m.commissions) c where lower(btrim(c)) =
          lower(btrim(coalesce(payload->>'commission', payload->'sourceImport'->>'commission', '')))
      ))))
  )
$$;
revoke all on function private.cse_can_write(jsonb) from public, anon, authenticated;
grant execute on function private.cse_can_write(jsonb) to authenticated;

-- Les politiques permissives V9 continuent de contrôler les rôles et les auteurs.
-- Les restrictions supplémentaires s'appliquent à l'ancienne ET à la nouvelle commission.
drop policy if exists cse_scope_insert on public.cse_activities;
create policy cse_scope_insert on public.cse_activities as restrictive for insert to authenticated
with check (private.cse_can_write(payload));
drop policy if exists cse_scope_update on public.cse_activities;
create policy cse_scope_update on public.cse_activities as restrictive for update to authenticated
using ((select private.cse_current_role()) = 'reviewer' or private.cse_can_write(payload))
with check ((select private.cse_current_role()) = 'reviewer' or private.cse_can_write(payload));
drop policy if exists cse_scope_doc_insert on public.cse_documents;
create policy cse_scope_doc_insert on public.cse_documents as restrictive for insert to authenticated
with check (private.cse_can_write('{}'::jsonb));
drop policy if exists cse_scope_doc_update on public.cse_documents;
create policy cse_scope_doc_update on public.cse_documents as restrictive for update to authenticated
using (private.cse_can_write('{}'::jsonb)) with check (private.cse_can_write('{}'::jsonb));

-- L'adresse est lue dans Auth après vérification par e-mail. Aucun rôle ne vient du client.
create or replace function public.cse_claim_access() returns void
language plpgsql security definer set search_path = '' as $$
declare address text; invitation private.cse_pending;
begin
  select lower(email) into address from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if address is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(address, 13));
  delete from private.cse_pending where email = address returning * into invitation;
  if found then
    insert into public.cse_members(user_id,role,commissions) values(auth.uid(),invitation.role,invitation.commissions)
    on conflict (user_id) do update set role = excluded.role, commissions = excluded.commissions;
  end if;
end $$;

create or replace function public.cse_list_accounts()
returns table(email text, role text, commissions text[], pending boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration requise'; end if;
  return query select lower(u.email)::text, m.role, m.commissions, false from public.cse_members m join auth.users u on u.id=m.user_id
    union all select p.email,p.role,p.commissions,true from private.cse_pending p order by 1;
end $$;

create or replace function public.cse_set_access(address text, member_role text, scopes text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid; names text[];
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration requise'; end if;
  address := lower(btrim(address));
  if address is null or address !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(address)>254 then raise exception 'Adresse invalide'; end if;
  if member_role is not null and member_role not in ('editor','reviewer','admin') then raise exception 'Rôle invalide'; end if;
  perform pg_advisory_xact_lock(hashtextextended(address, 13));
  select id into target from auth.users where lower(email) = address and email_confirmed_at is not null;
  if target = auth.uid() then raise exception 'Votre propre accès est protégé'; end if;
  if member_role = 'editor' and scopes is not null then
    if exists (select from unnest(scopes) c where c is null or length(btrim(c)) not between 1 and 120) then raise exception 'Commission invalide'; end if;
    names := array(select distinct btrim(c) from unnest(scopes) c order by 1);
  end if;
  delete from private.cse_pending where email = address;
  if member_role is null then delete from public.cse_members where user_id=target;
  elsif target is null then insert into private.cse_pending values(address,member_role,names);
  else insert into public.cse_members(user_id,role,commissions) values(target,member_role,names)
    on conflict (user_id) do update set role=excluded.role, commissions=excluded.commissions;
  end if;
end $$;

-- Une ancienne copie locale ne peut pas repeupler un espace remis à zéro.
create table if not exists private.cse_workspace (
  singleton boolean primary key check (singleton), generation integer not null default 0
);
insert into private.cse_workspace(singleton) values(true) on conflict do nothing;
revoke all on private.cse_workspace from public, anon, authenticated;
create or replace function public.cse_workspace_generation() returns integer
language sql stable security definer set search_path = '' as $$
  select generation from private.cse_workspace where private.cse_current_role() is not null
$$;
create or replace function private.cse_guard_generation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare current_generation integer; supplied text;
begin
  select generation into current_generation from private.cse_workspace for share;
  supplied := nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info';
  if current_generation > 0 and supplied is distinct from ('cse-studio/13 generation/' || current_generation::text) then raise exception 'Cette copie précède la remise à zéro'; end if;
  return new;
end $$;
drop trigger if exists cse_generation on public.cse_activities;
create trigger cse_generation before insert or update on public.cse_activities for each row execute function private.cse_guard_generation();
drop trigger if exists cse_generation on public.cse_documents;
create trigger cse_generation before insert or update on public.cse_documents for each row execute function private.cse_guard_generation();

create or replace function public.cse_reset_workspace() returns integer
language plpgsql security definer set search_path = '' as $$
declare next_generation integer;
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration requise'; end if;
  update private.cse_workspace set generation=generation+1 returning generation into next_generation;
  delete from public.cse_documents;
  delete from public.cse_activities;
  delete from public.cse_changes;
  return next_generation;
end $$;

-- Le journal V9 traite deux types de lignes, dont une seule a un statut éditorial.
create or replace function private.cse_log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare status text; row_id text; row_version integer;
begin
  if tg_op='DELETE' then row_id:=old.id::text; row_version:=old.version;
    if tg_table_name='cse_activities' then status:=old.editorial_status; end if;
  else row_id:=new.id::text; row_version:=new.version;
    if tg_table_name='cse_activities' then status:=new.editorial_status; end if;
  end if;
  insert into public.cse_changes(actor,table_name,row_id,action,version,editorial_status)
    values(auth.uid(),tg_table_name,row_id,tg_op,row_version,status);
  return null;
end $$;
revoke all on function private.cse_guard_generation() from public, anon, authenticated;
revoke all on function public.cse_claim_access(), public.cse_list_accounts(), public.cse_set_access(text,text,text[]),
  public.cse_workspace_generation(), public.cse_reset_workspace() from public, anon, authenticated;
grant execute on function public.cse_claim_access(), public.cse_list_accounts(), public.cse_set_access(text,text,text[]),
  public.cse_workspace_generation(), public.cse_reset_workspace() to authenticated;
commit;

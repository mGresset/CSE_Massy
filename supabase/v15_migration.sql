-- CSE Studio V15, après v14_1_accounts.sql
begin;
create table if not exists private.cse15_contact (
  singleton boolean primary key check (singleton),
  instruction text not null check (length(instruction) between 1 and 300)
);
revoke all on private.cse15_contact from public, anon, authenticated;
create or replace function public.cse15_contact() returns text
language sql stable security definer set search_path='' as $$
  select instruction from private.cse15_contact where singleton
$$;
create or replace function public.cse15_set_contact(instruction text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration requise'; end if;
  insert into private.cse15_contact values(true,btrim(instruction))
    on conflict(singleton) do update set instruction=excluded.instruction;
end $$;

-- La demande initiale réserve les droits. Si Auth échoue, un nouveau lien peut être
-- demandé pour cette même réservation sans changer son rôle ni créer de doublon.
create or replace function public.cse15_link_target(address text,purpose text,member_role text,scopes text[])
returns text language plpgsql security definer set search_path='' as $$
declare confirmed boolean;
begin
  if private.cse_current_role() is distinct from 'admin' or not exists (
    select from jsonb_array_elements(auth.jwt()->'amr') a where a->>'method' in ('totp','mfa/totp')
      and to_timestamp((a->>'timestamp')::double precision) between now()-interval '5 minutes' and now()+interval '10 seconds'
  ) then raise exception 'Confirmez votre code administrateur'; end if;
  address:=lower(btrim(address));
  if address is null or length(address)>254 or address !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    then raise exception 'Adresse invalide'; end if;
  perform pg_advisory_xact_lock(hashtextextended(address,13));
  if exists(select from auth.users u where u.id=auth.uid() and lower(u.email)=address)
    then raise exception 'Utilisez un autre administrateur pour votre propre compte'; end if;
  select u.email_confirmed_at is not null into confirmed from auth.users u where lower(u.email)=address;
  if purpose='create' then
    if private.cse_account_allowed(address) then raise exception 'Cette adresse existe déjà. Vérifiez la liste des membres.'; end if;
    if member_role is null then raise exception 'Rôle requis'; end if;
    perform public.cse_set_access(address,member_role,scopes);
  elsif purpose is distinct from 'recover' or not private.cse_account_allowed(address) then
    raise exception 'Compte non autorisé dans cet espace';
  end if;
  return case when confirmed then 'recovery' else 'invite' end;
end $$;

-- Un numéro supprimé conserve sa preuve d'envoi jusqu'à la remise à zéro de l'espace.
alter table private.cse14_delivery drop constraint if exists cse14_delivery_issue_fkey;
create or replace function private.cse15_clear_receipts() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from private.cse14_delivery;
  return new;
end $$;
revoke all on function private.cse15_clear_receipts() from public,anon,authenticated;
drop trigger if exists cse15_reset_receipts on private.cse_workspace;
create trigger cse15_reset_receipts after update of generation on private.cse_workspace
  for each row when (new.generation<>old.generation) execute function private.cse15_clear_receipts();

create or replace function public.cse15_send(target text, epoch integer, sent_on date,
  expected_version integer, expected_groups jsonb, edition jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare already_sent boolean; sources jsonb;
begin
  perform private.cse14_epoch(epoch);
  if not private.cse_can_write('{}') then raise exception 'Coordination requise'; end if;
  select payload->'reviewItems' into sources from public.cse_documents where id=target and kind='issue' for update;
  select exists(select from private.cse14_delivery where issue=target) into already_sent;
  perform public.cse14_send(target,epoch,sent_on,expected_version,expected_groups);
  if already_sent then return; end if;
  if jsonb_typeof(edition) is distinct from 'array' or exists (
    select from jsonb_array_elements(edition) x cross join unnest(array['id','title','regEnd','price','content']) k
      where jsonb_typeof(x->k) is distinct from 'string'
  ) or
     (select coalesce(jsonb_agg(x->>'id' order by x->>'id'),'[]') from jsonb_array_elements(edition) x)
     is distinct from
     (select coalesce(jsonb_agg(x->>'id' order by x->>'id'),'[]') from jsonb_array_elements(sources) x)
  then raise exception 'Les fiches ont changé. Actualisez le numéro.'; end if;
  update private.cse14_delivery set receipt=receipt||jsonb_build_object('edition',edition) where issue=target;
end $$;
create or replace function public.cse15_previous(target text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if private.cse_current_role() is null then raise exception 'Compte autorisé requis'; end if;
  return (select d.receipt from private.cse14_delivery d left join private.cse14_delivery t on t.issue=target
    where d.issue<>target and (t.issue is null or
      (d.receipt->>'date',(d.receipt->>'at')::timestamptz,d.issue) <
      (t.receipt->>'date',(t.receipt->>'at')::timestamptz,t.issue))
    order by d.receipt->>'date' desc,(d.receipt->>'at')::timestamptz desc,d.issue desc limit 1);
end $$;
revoke all on function public.cse15_contact(), public.cse15_set_contact(text),
  public.cse15_link_target(text,text,text,text[]),public.cse15_previous(text),
  public.cse15_send(text,integer,date,integer,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.cse15_contact() to anon,authenticated;
grant execute on function public.cse15_set_contact(text),public.cse15_link_target(text,text,text,text[]),
  public.cse15_previous(text),public.cse15_send(text,integer,date,integer,jsonb,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;

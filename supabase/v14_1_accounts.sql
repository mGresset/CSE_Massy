-- CSE Studio 14.1. Appliquer après v14_migration.sql.
begin;
create table if not exists private.cse_access_requests (
  id uuid primary key default gen_random_uuid(), email text unique not null,
  full_name text not null, commission text not null, created_at timestamptz not null default now()
);
create table if not exists private.cse_first_admin (
  singleton boolean primary key default true check(singleton), installed_at timestamptz not null default now()
);
insert into private.cse_first_admin(singleton) select true where exists(select from public.cse_members where role='admin')
  or exists(select from private.cse_pending where role='admin') on conflict do nothing;
create table if not exists private.cse_access_limits (
  bucket text primary key, since timestamptz not null, hits integer not null
);
create table if not exists private.cse_account_mail (
  id uuid primary key default gen_random_uuid(), email text unique not null, kind text not null check(kind in ('activate','notify')),
  attempts integer not null default 0, available_at timestamptz not null default now(), lease uuid
);
revoke all on private.cse_access_requests, private.cse_first_admin, private.cse_access_limits, private.cse_account_mail from public, anon, authenticated;

-- Toutes les politiques historiques et les RPC de suivi passent par ces contrôles.
create or replace function private.cse_current_role() returns text language sql stable security definer set search_path='' as $$
  select role from public.cse_members where user_id=auth.uid() and (role<>'admin' or auth.jwt()->>'aal'='aal2')
$$;
create or replace function private.cse_can_write(payload jsonb) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.cse_members m where m.user_id=auth.uid() and private.cse_current_role()=m.role and
    (m.role='admin' or (m.role='editor' and (m.commissions is null or exists(select from unnest(m.commissions) c
      where lower(btrim(c))=lower(btrim(coalesce(payload->>'commission',payload->'sourceImport'->>'commission',''))))))))
$$;
create or replace function private.cse_account_allowed(address text) returns boolean language sql stable set search_path='' as $$
  select exists(select from private.cse_pending p where p.email=address) or exists(
    select from public.cse_members m join auth.users u on u.id=m.user_id where lower(u.email)=address and u.email_confirmed_at is not null)
$$;
create or replace function private.cse_rate(bucket_name text, maximum integer) returns boolean language plpgsql set search_path='' as $$
declare used integer;
begin
  insert into private.cse_access_limits as l values(bucket_name,now(),1)
  on conflict(bucket) do update set hits=case when l.since<now()-interval '1 hour' then 1 else l.hits+1 end,
    since=case when l.since<now()-interval '1 hour' then now() else l.since end returning hits into used;
  return used<=maximum;
end $$;
create or replace function private.cse_queue_mail(address text, purpose text) returns void language sql set search_path='' as $$
  insert into private.cse_account_mail(email,kind) values(address,purpose)
  on conflict(email) do update set kind=excluded.kind,attempts=0,available_at=now(),lease=null,id=gen_random_uuid()
  where cse_account_mail.kind<>excluded.kind or cse_account_mail.available_at<now()
$$;

-- Appel exclusivement serveur. owner_email provient du secret de déploiement.
create or replace function public.cse15_start(address text, purpose text, person text, team text, owner_email text)
returns void language plpgsql security definer set search_path='' as $$
begin
  address:=lower(btrim(address));
  if address is null or length(address)>254 or address !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    or purpose not in ('request','recover') then return; end if;
  if not private.cse_rate('public',120) then return; end if;
  delete from private.cse_access_limits where since<now()-interval '2 hours';
  if not private.cse_rate('email:'||md5(address),3) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(address,13));
  if address=lower(btrim(owner_email)) then
    insert into private.cse_first_admin(singleton) select true where
      not exists(select from public.cse_members where role='admin') and not exists(select from private.cse_pending where role='admin')
      on conflict do nothing;
    if found then
      insert into private.cse_pending values(address,'admin',null)
        on conflict(email) do update set role='admin',commissions=null;
    end if;
  end if;
  if private.cse_account_allowed(address) then
    if purpose='recover' or exists(select from private.cse_pending p where p.email=address) then
      perform private.cse_queue_mail(address,'activate');
    end if;
  elsif purpose='request' and length(btrim(person)) between 1 and 120 and length(btrim(team)) between 1 and 120 then
    insert into private.cse_access_requests(email,full_name,commission) values(address,btrim(person),btrim(team)) on conflict do nothing;
    if found then perform private.cse_queue_mail(address,'notify'); end if;
  end if;
end $$;

create or replace function public.cse15_requests() returns table(id uuid,email text,full_name text,commission text,created_at timestamptz) language plpgsql security definer set search_path='' as $$
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration et double authentification requises'; end if;
  return query select r.id,r.email,r.full_name,r.commission,r.created_at from private.cse_access_requests r order by r.created_at;
end $$;
create or replace function public.cse15_decide(address text, member_role text, scopes text[], request_id uuid, decision text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration et double authentification requises'; end if;
  address:=lower(btrim(address));
  perform pg_advisory_xact_lock(hashtextextended(address,13));
  if request_id is not null then
    delete from private.cse_access_requests where id=request_id and email=address;
    if not found then raise exception 'Cette demande a déjà été traitée'; end if;
  end if;
  if decision='reject' and request_id is not null then
    delete from private.cse_account_mail where email=address and kind='notify'; return;
  end if;
  if decision is distinct from 'invite' or member_role is null then raise exception 'Décision inconnue'; end if;
  perform public.cse_set_access(address,member_role,scopes);
  delete from private.cse_access_requests where email=address;
  perform private.cse_queue_mail(address,'activate');
end $$;
create or replace function public.cse15_take_mail() returns jsonb language plpgsql security definer set search_path='' as $$
declare job private.cse_account_mail; recipients text[]; link_type text;
begin
  select * into job from private.cse_account_mail where available_at<=now() order by available_at for update skip locked limit 1;
  if not found then return null; end if;
  if job.kind='notify' and exists(select from private.cse_access_requests where email=job.email) then
    select array_agg(u.email) into recipients from public.cse_members m join auth.users u on u.id=m.user_id
      where m.role='admin' and u.email_confirmed_at is not null;
    if recipients is null then
      update private.cse_account_mail set available_at=now()+interval '5 minutes' where id=job.id; return '{"skip":true}';
    end if;
  elsif job.kind='activate' and private.cse_account_allowed(job.email) then
    recipients:=array[job.email];
    select case when exists(select from auth.users where lower(email)=job.email and email_confirmed_at is not null)
      then 'recovery' else 'invite' end into link_type;
  else
    delete from private.cse_account_mail where id=job.id; return '{"skip":true}';
  end if;
  update private.cse_account_mail set attempts=attempts+1,lease=gen_random_uuid(),available_at=now()+interval '5 minutes'
    where id=job.id returning * into job;
  return jsonb_build_object('id',job.id,'lease',job.lease,'kind',job.kind,'recipients',recipients,'link_type',link_type);
end $$;
create or replace function public.cse15_finish_mail(job_id uuid, token uuid, delivered boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if delivered then delete from private.cse_account_mail where id=job_id and lease=token;
  else update private.cse_account_mail set lease=null,available_at=now()+interval '1 minute'*least(attempts,30) where id=job_id and lease=token; end if;
end $$;
create or replace function public.cse15_mail_status() returns integer language plpgsql security definer set search_path='' as $$
begin
  if private.cse_current_role() is distinct from 'admin' then raise exception 'Administration requise'; end if;
  return (select count(*)::integer from private.cse_account_mail);
end $$;
revoke all on function private.cse_rate(text,integer), private.cse_account_allowed(text), private.cse_queue_mail(text,text),
  public.cse15_start(text,text,text,text,text),public.cse15_take_mail(),public.cse15_finish_mail(uuid,uuid,boolean),
  public.cse15_requests(),public.cse15_decide(text,text,text[],uuid,text),public.cse15_mail_status() from public,anon,authenticated;
grant execute on function public.cse15_start(text,text,text,text,text),public.cse15_take_mail(),public.cse15_finish_mail(uuid,uuid,boolean) to service_role;
grant execute on function public.cse15_requests(), public.cse15_decide(text,text,text[],uuid,text),public.cse15_mail_status() to authenticated;
create table if not exists private.cse_mail_worker (singleton boolean primary key check(singleton), token uuid not null default gen_random_uuid());
insert into private.cse_mail_worker(singleton) values(true) on conflict do nothing;
revoke all on private.cse_mail_worker from public,anon,authenticated;
create or replace function public.cse15_worker_ok(worker_token text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from private.cse_mail_worker w where w.token::text=worker_token)
$$;
revoke all on function public.cse15_worker_ok(text) from public,anon,authenticated;
grant execute on function public.cse15_worker_ok(text) to service_role;
notify pgrst,'reload schema';
commit;


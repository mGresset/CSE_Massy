-- CSE Studio V14. Exécuter après la migration V13 dans le même projet.
begin;
create table if not exists private.cse14_comments (
  id uuid primary key, activity uuid not null references public.cse_activities on delete cascade,
  parent uuid references private.cse14_comments on delete cascade, body text not null,
  author text not null, at timestamptz not null default now(), resolved_at timestamptz, resolved_by text
);
create index if not exists cse14_comments_activity on private.cse14_comments(activity,at);
create table if not exists private.cse14_history (
  sequence bigint generated always as identity primary key, activity uuid not null references public.cse_activities on delete cascade,
  author text not null, at timestamptz not null default now(), changes jsonb not null
);
create index if not exists cse14_history_activity on private.cse14_history(activity,sequence);
create table if not exists private.cse14_ready (
  issue text not null references public.cse_documents on delete cascade, commission text not null,
  signature text not null, author text not null, at timestamptz not null default now(), primary key(issue,commission)
);
create table if not exists private.cse14_delivery (
  issue text primary key references public.cse_documents on delete cascade, receipt jsonb not null
);
revoke all on private.cse14_comments, private.cse14_history, private.cse14_ready, private.cse14_delivery from public, anon, authenticated;

create or replace function private.cse14_author() returns text language sql stable set search_path='' as $$
  select coalesce((select email from auth.users where id=auth.uid()),'Administration du projet')
$$;
create or replace function private.cse14_values(p jsonb,t text,s text) returns jsonb language sql immutable set search_path='' as $$
  select (p - array['id','version','updatedAt','createdAt','legacy','cloud','autoArchived','photos','photoMeta'])
    || jsonb_build_object('title',t,'editorialStatus',s,'photos',
      jsonb_build_object('images',
        (select coalesce(jsonb_agg(left(md5(v),12) order by n),'[]') from jsonb_array_elements_text(
           case when jsonb_typeof(p->'photos')='array' then p->'photos' else '[]' end) with ordinality as ph(v,n)),
        'cadrages',(select coalesce(jsonb_object_agg(left(md5(k),12),v),'{}') from jsonb_each(
           case when jsonb_typeof(p->'photoMeta')='object' then p->'photoMeta' else '{}' end) as frame(k,v))))
$$;
create or replace function private.cse14_audit() returns trigger language plpgsql security definer set search_path='' as $$
declare previous jsonb; current_values jsonb; delta jsonb;
begin
  if tg_op='INSERT' then
    delta:=jsonb_build_object('created',jsonb_build_array(null,new.title));
  else
    previous:=private.cse14_values(old.payload,old.title,old.editorial_status);
    current_values:=private.cse14_values(new.payload,new.title,new.editorial_status);
    select jsonb_object_agg(k,jsonb_build_array(previous->k,current_values->k)) into delta
      from jsonb_object_keys(previous || current_values) k where previous->k is distinct from current_values->k;
  end if;
  if delta is not null then insert into private.cse14_history(activity,author,changes)
    values(new.id,private.cse14_author(),delta); end if;
  return new;
end $$;
drop trigger if exists cse14_audit on public.cse_activities;
create trigger cse14_audit after insert or update on public.cse_activities for each row execute function private.cse14_audit();

create or replace function public.cse14_item(target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if private.cse_current_role() is null or not exists(select from public.cse_activities where id=target) then raise exception 'Fiche partagée inaccessible'; end if;
  return jsonb_build_object('comments',(select coalesce(jsonb_agg(to_jsonb(c)-'activity' order by c.at,c.id),'[]') from private.cse14_comments c where activity=target),
    'history',(select coalesce(jsonb_agg(to_jsonb(h)-'activity'-'sequence' order by sequence desc),'[]') from private.cse14_history h where activity=target));
end $$;
create or replace function private.cse14_epoch(epoch integer) returns void language plpgsql set search_path='' as $$
begin
  if private.cse_current_role() is null then raise exception 'Accès membre requis'; end if;
  if epoch is distinct from (select generation from private.cse_workspace for share) then raise exception 'Espace réinitialisé. Synchronisez cet appareil.'; end if;
end $$;
create or replace function public.cse14_comment(target uuid, epoch integer, action text, entry uuid, thread uuid, message text)
returns void language plpgsql security definer set search_path='' as $$
declare source jsonb; subject private.cse14_comments; existing private.cse14_comments;
begin
  perform private.cse14_epoch(epoch);
  select payload into source from public.cse_activities where id=target for share;
  if source is null or not (private.cse_can_write(source) or coalesce(private.cse_current_role()='reviewer',false)) then raise exception 'Droit de discussion requis pour cette fiche'; end if;
  if action='add' then
    if entry is null or length(btrim(coalesce(message,''))) not between 1 and 2000 then raise exception 'Saisissez un commentaire de 1 à 2 000 caractères'; end if;
    select * into existing from private.cse14_comments where id=entry;
    if found then
      if existing.activity=target and existing.parent is not distinct from thread and existing.author=private.cse14_author() and existing.body=btrim(message) then return; end if;
      raise exception 'Identifiant de commentaire déjà utilisé';
    end if;
  end if;
  if thread is not null then
    select * into subject from private.cse14_comments where id=thread and activity=target and parent is null for update;
    if not found then raise exception 'Discussion introuvable'; end if;
  end if;
  if action='resolve' and thread is not null then
    update private.cse14_comments set resolved_at=now(),resolved_by=private.cse14_author() where id=thread and resolved_at is null;
  elsif action='add' then
    if subject.resolved_at is not null then raise exception 'Cette discussion est déjà résolue'; end if;
    insert into private.cse14_comments(id,activity,parent,body,author) values(entry,target,thread,btrim(message),private.cse14_author())
      on conflict (id) do nothing;
    if not found and not exists(select from private.cse14_comments c where c.id=entry and c.activity=target
      and c.parent is not distinct from thread and c.body=btrim(message) and c.author=private.cse14_author())
      then raise exception 'Identifiant de commentaire déjà utilisé'; end if;
  else raise exception 'Action de discussion inconnue'; end if;
end $$;

-- La liste des sources est calculée par le même moteur que la couverture et le programme.
-- Les versions des fiches vivantes et les attributions sont relues côté serveur.
create or replace function private.cse14_groups(doc public.cse_documents) returns jsonb language sql stable set search_path='' as $$
  with sources as (
    select m->>'id' as id, m->>'cloudId' as cloud_id, m->>'layout' as layout,
      case when m ? 'frozen' then m->>'commission' else coalesce(a.payload->>'commission',a.payload->'sourceImport'->>'commission') end as name,
      case when m ? 'frozen' then m->>'frozen' else a.version::text end as revision
    from jsonb_array_elements(doc.payload->'reviewItems') m
    left join public.cse_activities a on
      (m ? 'cloudId' and a.id=case when m->>'cloudId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (m->>'cloudId')::uuid end)
      or (not (m ? 'cloudId') and a.payload->>'id'=m->>'id')
  ), groups as (
    select lower(btrim(coalesce(name,''))) as key, min(btrim(coalesce(name,''))) as label, count(*) as count,
      jsonb_object_agg(id,revision) as versions, bool_and(revision is not null) as available, md5(jsonb_agg(jsonb_build_array(id,cloud_id,revision,layout) order by id)::text) as signature
    from sources group by lower(btrim(coalesce(name,'')))
  )
  select coalesce(jsonb_agg(to_jsonb(g) || jsonb_build_object('ready',coalesce(r.signature=g.signature,false),
    'at',r.at,'author',r.author) order by g.key),'[]') from groups g left join private.cse14_ready r on r.issue=doc.id and r.commission=g.key
$$;
create index if not exists cse14_activity_source on public.cse_activities((payload->>'id'));
create or replace function public.cse14_issue(target text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare doc public.cse_documents; receipt jsonb;
begin
  select * into doc from public.cse_documents where id=target and kind='issue';
  if not found or private.cse_current_role() is null then raise exception 'Numéro partagé inaccessible'; end if;
  select d.receipt into receipt from private.cse14_delivery d where issue=target;
  if receipt is null and jsonb_typeof(doc.payload->'reviewItems') is distinct from 'array' then
    raise exception 'La coordination doit synchroniser ce numéro avec la V14.'; end if;
  return jsonb_build_object('version',doc.version,'week',doc.payload->'week','year',doc.payload->'year',
    'sources',doc.payload->'reviewItems','groups',coalesce(receipt->'groups',private.cse14_groups(doc)), 'sent',receipt);
end $$;

create or replace function public.cse14_confirm(target text, epoch integer, team text, expected text) returns void
language plpgsql security definer set search_path='' as $$
declare doc public.cse_documents; g jsonb;
begin
  perform private.cse14_epoch(epoch);
  select * into doc from public.cse_documents where id=target and kind='issue' for update;
  if not found or not private.cse_can_write(jsonb_build_object('commission',team)) then raise exception 'Droit de confirmation requis pour cette commission'; end if;
  if exists(select from private.cse14_delivery where issue=target) then raise exception 'Envoi déjà consigné'; end if;
  select value into g from jsonb_array_elements(private.cse14_groups(doc)) where value->>'key'=team;
  if g is null or not (g->>'available')::boolean or g->>'signature' is distinct from expected then raise exception 'La sélection a changé. Relisez les fiches avant de confirmer.'; end if;
  insert into private.cse14_ready(issue,commission,signature,author) values(target,team,expected,private.cse14_author())
    on conflict(issue,commission) do update set signature=excluded.signature,author=excluded.author,at=now()
    where cse14_ready.signature<>excluded.signature;
end $$;
create or replace function public.cse14_send(target text, epoch integer, sent_on date, expected_version integer, expected_groups jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare doc public.cse_documents; groups_now jsonb; previous_date text;
begin
  perform private.cse14_epoch(epoch);
  if not private.cse_can_write('{}') then raise exception 'Coordination requise'; end if;
  select * into doc from public.cse_documents where id=target and kind='issue' for update;
  if not found then raise exception 'Numéro introuvable'; end if;
  select receipt->>'date' into previous_date from private.cse14_delivery where issue=target;
  if found then
    if previous_date is distinct from sent_on::text then raise exception 'Envoi déjà consigné le %',previous_date; end if;
    return;
  end if;
  if sent_on is null or not isfinite(sent_on) or sent_on>(now() at time zone 'Europe/Paris')::date then raise exception 'La date réelle doit être antérieure ou égale à aujourd’hui'; end if;
  groups_now:=private.cse14_groups(doc);
  if doc.version is distinct from expected_version or jsonb_typeof(doc.payload->'reviewItems') is distinct from 'array'
    or groups_now is distinct from expected_groups or exists(select from jsonb_array_elements(groups_now) g where not (g->>'available')::boolean)
    then raise exception 'Le numéro ou son suivi a changé. Actualisez avant de consigner l’envoi.'; end if;
  insert into private.cse14_delivery values(target,jsonb_build_object('date',sent_on,'at',now(),'author',private.cse14_author(),
    'issue',target,'week',doc.payload->'week','year',doc.payload->'year','title',doc.payload->'title','version',doc.version,'groups',groups_now));
end $$;
revoke all on function private.cse14_author(), private.cse14_values(jsonb,text,text), private.cse14_audit(), private.cse14_epoch(integer),
 private.cse14_groups(public.cse_documents) from public,anon,authenticated;
revoke all on function public.cse14_item(uuid), public.cse14_comment(uuid,integer,text,uuid,uuid,text),
 public.cse14_issue(text), public.cse14_confirm(text,integer,text,text), public.cse14_send(text,integer,date,integer,jsonb) from public,anon,authenticated;
grant execute on function public.cse14_item(uuid), public.cse14_comment(uuid,integer,text,uuid,uuid,text),
 public.cse14_issue(text), public.cse14_confirm(text,integer,text,text), public.cse14_send(text,integer,date,integer,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;


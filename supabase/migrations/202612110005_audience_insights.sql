begin;
-- Contact groups are self-reported, not verified participant identities.
create function private.audience_rows(wid uuid) returns table(
  contact_key text,participant_name text,contact text,responses bigint,campaigns bigint,
  new_responses bigint,followup bigint,first_seen timestamptz,last_seen timestamptz
) language sql stable security definer set search_path='' as $$
  select case when trim(s.participant_contact)<>'' then md5(wid::text||':contact:'||lower(trim(s.participant_contact))) else md5(wid::text||':response:'||s.id::text) end,
    (array_agg(s.participant_name order by s.created_at desc,s.id desc))[1],
    (array_agg(s.participant_contact order by s.created_at desc,s.id desc))[1],
    count(*),count(distinct s.campaign_id),count(*) filter(where s.review_status='new'),
    count(*) filter(where s.review_status='needs_followup'),min(s.created_at),max(s.created_at)
  from public.campaign_submissions s where s.workspace_id=wid and s.consent_at is not null group by 1;
$$;
revoke all on function private.audience_rows(uuid) from public,anon,authenticated;
create table public.audience_annotations(
  workspace_id uuid not null references public.workspaces on delete cascade,
  contact_key text not null check(contact_key ~ '^[a-f0-9]{32}$'),
  note text not null default '' check(char_length(note)<=1000),
  tags text[] not null default '{}' check(cardinality(tags)<=5),
  updated_at timestamptz not null default now(),updated_by uuid references auth.users,
  primary key(workspace_id,contact_key)
);
alter table public.audience_annotations enable row level security;
create policy audience_annotations_read on public.audience_annotations for select to authenticated using(private.has_role(workspace_id));
revoke all on public.audience_annotations from public,anon,authenticated;
grant select on public.audience_annotations to authenticated;

create function public.workspace_audience(p_workspace_id uuid,p_search text default '',p_segment text default 'all',p_tag text default '',p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not private.has_role(p_workspace_id) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_search is null or char_length(p_search)>80 or p_tag is null or char_length(p_tag)>24 or p_segment is null or p_segment not in ('all','new','returning','followup') or p_page is null or p_page not between 1 and 10000 then raise exception 'Invalid audience filter'; end if;
  with groups as (
    select r.*,coalesce(n.tags,'{}'::text[]) as tags from private.audience_rows(p_workspace_id) r left join public.audience_annotations n on n.workspace_id=p_workspace_id and n.contact_key=r.contact_key
  ), filtered as (
    select * from groups where (p_search='' or position(lower(p_search) in lower(participant_name||' '||contact))>0)
      and (p_tag='' or p_tag=any(tags)) and (p_segment='all' or (p_segment='new' and new_responses>0) or (p_segment='returning' and responses>1) or (p_segment='followup' and followup>0))
  ), paged as (select * from filtered order by last_seen desc,contact_key limit 20 offset (p_page-1)*20)
  select jsonb_build_object('total',(select count(*) from filtered),'rows',(select coalesce(jsonb_agg(to_jsonb(paged)),'[]') from paged),
    'summary',(select jsonb_build_object('groups',count(*),'responses',coalesce(sum(responses),0),'returning',count(*) filter(where responses>1),'followup',count(*) filter(where followup>0)) from groups),
    'tags',(select coalesce(jsonb_agg(tag order by tag),'[]') from (select distinct unnest(tags) tag from groups) t)) into result;
  return result;
end; $$;

create function public.workspace_audience_detail(p_workspace_id uuid,p_contact_key text,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare profile jsonb; result jsonb;
begin
  if not private.has_role(p_workspace_id) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_contact_key is null or p_contact_key !~ '^[a-f0-9]{32}$' or p_page is null or p_page not between 1 and 10000 then raise exception 'Invalid audience request'; end if;
  select to_jsonb(r) into profile from private.audience_rows(p_workspace_id) r where r.contact_key=p_contact_key;
  if profile is null then return null; end if;
  with entries as (
    select s.id,s.campaign_id,c.title as campaign_title,s.participant_name,s.review_status,s.feedback,s.campaign_revision,s.created_at
    from public.campaign_submissions s join public.campaigns c on c.id=s.campaign_id
    where s.workspace_id=p_workspace_id and s.consent_at is not null and
      (case when trim(s.participant_contact)<>'' then md5(p_workspace_id::text||':contact:'||lower(trim(s.participant_contact))) else md5(p_workspace_id::text||':response:'||s.id::text) end)=p_contact_key
    order by s.created_at desc,s.id desc limit 20 offset (p_page-1)*20
  ) select jsonb_build_object('profile',profile,'annotation',coalesce((select jsonb_build_object('note',note,'tags',tags,'updated_at',updated_at) from public.audience_annotations where workspace_id=p_workspace_id and contact_key=p_contact_key),'{"note":"","tags":[]}'),
    'rows',coalesce(jsonb_agg(to_jsonb(entries)),'[]')) into result from entries;
  return result;
end; $$;

create function public.annotate_audience(p_workspace_id uuid,p_contact_key text,p_note text,p_tags text[]) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_contact_key is null or p_contact_key !~ '^[a-f0-9]{32}$' or p_note is null or char_length(p_note)>1000 or p_tags is null or cardinality(p_tags)>5 or exists(select 1 from unnest(p_tags) tag where tag is null or tag !~ '^[a-z0-9][a-z0-9-]{0,23}$') then raise exception 'Invalid annotation'; end if;
  if not exists(select 1 from private.audience_rows(p_workspace_id) where contact_key=p_contact_key) then raise exception 'Contact group not found'; end if;
  insert into public.audience_annotations(workspace_id,contact_key,note,tags,updated_by) values(p_workspace_id,p_contact_key,p_note,array(select distinct unnest(p_tags)),auth.uid())
    on conflict(workspace_id,contact_key) do update set note=excluded.note,tags=excluded.tags,updated_at=now(),updated_by=auth.uid();
  insert into public.audit_events(workspace_id,actor_id,event_type) values(p_workspace_id,auth.uid(),'audience.annotation_updated');
end; $$;

create function public.workspace_campaign_insights(p_workspace_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not private.has_role(p_workspace_id) then raise exception 'Access denied' using errcode='42501'; end if;
  with responses as (select * from public.campaign_submissions where workspace_id=p_workspace_id),
  campaign_rows as (
    select c.id,c.title,c.status,count(s.id) as responses,count(s.id) filter(where s.review_status='new') as new_responses,
      count(s.id) filter(where s.review_status='reviewed') as reviewed,count(s.id) filter(where s.review_status='needs_followup') as followup,
      max(s.created_at) as last_response from public.campaigns c left join responses s on s.campaign_id=c.id where c.workspace_id=p_workspace_id group by c.id order by max(s.created_at) desc nulls last,c.id limit 100
  ), days as (
    select d::date as day from generate_series((now() at time zone 'UTC')::date-29,(now() at time zone 'UTC')::date,interval '1 day') d
  ), daily as (
    select day,count(r.id) as responses from days left join responses r on (r.created_at at time zone 'UTC')::date=day group by day order by day
  ), tasks as (
    select s.campaign_id,c.title as campaign_title,s.campaign_revision,t->>'id' as task_id,t->>'title' as title,count(*) as submissions,
      count(*) filter(where (t->>'id')::uuid=any(s.completed_task_ids)) as completed
    from responses s join public.campaigns c on c.id=s.campaign_id cross join lateral jsonb_array_elements(s.task_snapshot) t
    group by s.campaign_id,c.title,s.campaign_revision,t->>'id',t->>'title' order by s.campaign_id,s.campaign_revision desc,t->>'id' limit 200
  )
  select jsonb_build_object('summary',(select jsonb_build_object('responses',count(*),'new_responses',count(*) filter(where review_status='new'),'reviewed',count(*) filter(where review_status='reviewed'),'followup',count(*) filter(where review_status='needs_followup')) from responses),
    'campaign_count',(select count(*) from public.campaigns where workspace_id=p_workspace_id),
    'campaigns',(select coalesce(jsonb_agg(to_jsonb(campaign_rows)),'[]') from campaign_rows),
    'daily',(select coalesce(jsonb_agg(to_jsonb(daily)),'[]') from daily),
    'tasks',(select coalesce(jsonb_agg(to_jsonb(tasks)),'[]') from tasks)) into result;
  return result;
end; $$;
revoke all on function public.workspace_audience(uuid,text,text,text,integer),public.workspace_audience_detail(uuid,text,integer),public.annotate_audience(uuid,text,text,text[]),public.workspace_campaign_insights(uuid) from public,anon;
grant execute on function public.workspace_audience(uuid,text,text,text,integer),public.workspace_audience_detail(uuid,text,integer),public.annotate_audience(uuid,text,text,text[]),public.workspace_campaign_insights(uuid) to authenticated;
create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('schema_version',9,'audience_insights',to_regprocedure('public.workspace_campaign_insights(uuid)') is not null,'platform_admin_pipeline',exists(select 1 from information_schema.tables where table_schema='private' and table_name='platform_admins'),'ai_draft_pipeline',exists(select 1 from information_schema.tables where table_schema='public' and table_name='ai_draft_requests'),'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null
      and to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text)') is null,
    'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;
commit;

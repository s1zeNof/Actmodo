begin;
alter table public.campaigns add column starts_at timestamptz;
alter table public.campaigns add column ends_at timestamptz;
alter table public.campaigns add column responses_paused boolean not null default false;
alter table public.campaigns add column response_limit integer not null default 10000 check(response_limit between 1 and 10000);
alter table public.campaigns add constraint campaign_window_valid check(starts_at is null or ends_at is null or starts_at<ends_at);
alter table public.campaigns add column copy_request_id uuid;
alter table public.campaigns add column copied_from uuid references public.campaigns on delete set null;
create unique index campaign_copy_request on public.campaigns(workspace_id,copy_request_id) where copy_request_id is not null;

create function public.set_campaign_intake(p_workspace_id uuid,p_campaign_id uuid,p_starts_at timestamptz,p_ends_at timestamptz,p_paused boolean,p_limit integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_paused is null or p_limit is null or p_limit not between 1 and 10000 or (p_starts_at is not null and not isfinite(p_starts_at)) or (p_ends_at is not null and not isfinite(p_ends_at)) or (p_starts_at is not null and p_ends_at is not null and p_starts_at>=p_ends_at) then raise exception 'Invalid campaign window or response limit'; end if;
  perform 1 from public.campaigns where id=p_campaign_id and workspace_id=p_workspace_id for update;
  if not found then raise exception 'Campaign not found' using errcode='42501'; end if;
  update public.campaigns set starts_at=p_starts_at,ends_at=p_ends_at,responses_paused=p_paused,response_limit=p_limit,updated_at=now() where id=p_campaign_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'campaign.intake_updated',p_campaign_id);
end; $$;

create function public.duplicate_campaign(p_workspace_id uuid,p_campaign_id uuid,p_title text,p_slug text,p_request_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare source public.campaigns; existing public.campaigns; draft_tasks jsonb; result uuid;
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_request_id is null or char_length(trim(coalesce(p_title,''))) not between 2 and 120 or p_slug is null or p_slug !~ '^[a-z0-9][a-z0-9-]{1,47}$' then raise exception 'Invalid campaign copy'; end if;
  perform 1 from public.workspaces where id=p_workspace_id for update;
  select * into existing from public.campaigns where workspace_id=p_workspace_id and copy_request_id=p_request_id;
  if found then
    if existing.created_by<>auth.uid() or existing.copied_from is distinct from p_campaign_id or existing.title<>trim(p_title) or existing.slug<>p_slug then raise exception 'Copy request already used'; end if;
    return existing.id;
  end if;
  select * into source from public.campaigns where id=p_campaign_id and workspace_id=p_workspace_id for share;
  if not found then raise exception 'Campaign not found' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'title',title,'instruction',instruction,'required',required) order by position),'[]') into draft_tasks from public.campaign_tasks where campaign_id=p_campaign_id;
  result:=public.create_campaign(p_workspace_id,source.project_id,trim(p_title),p_slug,source.goal,source.summary,'manual',draft_tasks);
  update public.campaigns set copy_request_id=p_request_id,copied_from=p_campaign_id where id=result;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'campaign.duplicated',result);
  return result;
end; $$;

create or replace function public.get_published_campaign(p_workspace_slug text,p_campaign_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
  select c.published_snapshot || jsonb_build_object('workspace_name',w.name,'workspace_slug',w.slug,'workspace_logo_path',w.logo_path,'project_name',p.name,
    'campaign',(c.published_snapshot->'campaign') || jsonb_build_object('published_at',c.published_at,'revision',c.published_revision),
    'intake',jsonb_build_object('starts_at',c.starts_at,'ends_at',c.ends_at,'state',case
      when c.ends_at is not null and c.ends_at<=now() then 'ended'
      when c.responses_paused then 'paused'
      when (select count(*) from public.campaign_submissions s where s.campaign_id=c.id)>=c.response_limit then 'full'
      else 'open' end))
  from public.campaigns c join public.workspaces w on w.id=c.workspace_id join public.projects p on p.id=c.project_id and p.workspace_id=c.workspace_id
  where w.slug=lower(trim(p_workspace_slug)) and c.published_slug=lower(trim(p_campaign_slug)) and c.status='published' and (c.starts_at is null or c.starts_at<=now());
$$;
create or replace function public.set_campaign_status(
  p_workspace_id uuid,
  p_campaign_id uuid,
  p_status text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  existing_published timestamptz;
begin
  if not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_status not in ('draft','published','archived') then
    raise exception 'Invalid campaign status';
  end if;

  select published_at into existing_published
  from public.campaigns
  where id = p_campaign_id and workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'Campaign not found' using errcode = '42501';
  end if;

  if p_status = 'published' and not exists(
    select 1 from public.campaign_tasks where campaign_id = p_campaign_id and workspace_id = p_workspace_id
  ) then
    raise exception 'Add at least one task before publishing';
  end if;

  if p_status='published' and exists(select 1 from public.campaign_tasks where campaign_id=p_campaign_id and (char_length(trim(title))<2 or char_length(trim(instruction))<2)) then raise exception 'Complete all task titles and instructions before publishing'; end if;
  if p_status='published' and exists(select 1 from public.campaigns where id=p_campaign_id and ends_at is not null and ends_at<=now()) then raise exception 'Campaign window already ended. Update the schedule before publishing'; end if;
  update public.campaigns
  set status = p_status,
      published_at = case when p_status = 'published' then coalesce(existing_published, now()) else existing_published end,
      published_snapshot = case when p_status = 'published' then public.get_campaign_draft_snapshot(p_campaign_id) else published_snapshot end,
      published_slug = case when p_status = 'published' then slug else published_slug end,
      published_revision = case when p_status = 'published' then published_revision + 1 else published_revision end,
      updated_at = now()
  where id = p_campaign_id and workspace_id = p_workspace_id;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.' || p_status, p_campaign_id);
end; $$;

create or replace function public.submit_campaign_entry(
  p_workspace_slug text, p_campaign_slug text, p_participant_name text,
  p_participant_contact text, p_completed_task_ids uuid[], p_feedback text,
  p_expected_revision integer, p_request_id uuid, p_task_responses jsonb, p_consent boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cid uuid; wid uuid; snapshot jsonb; revision integer;
  valid_ids uuid[]; fingerprint text; existing_fingerprint text; sub_id uuid;
begin
  if p_request_id is null or p_expected_revision is null or p_expected_revision < 1 or p_consent is distinct from true then
    raise exception 'Submission consent and request information are required';
  end if;
  if char_length(coalesce(p_participant_name,'')) > 80 or char_length(coalesce(p_participant_contact,'')) > 160
    or char_length(trim(coalesce(p_feedback,''))) not between 2 and 2000
    or coalesce(cardinality(p_completed_task_ids),0) > 12
    or p_task_responses is null or jsonb_typeof(p_task_responses) <> 'object' then
    raise exception 'Invalid submission';
  end if;
  if (select count(*) from jsonb_each(p_task_responses)) > 12 or exists(
    select 1 from jsonb_each(p_task_responses) entry where jsonb_typeof(entry.value) <> 'string' or char_length(entry.value #>> '{}') > 2000
  ) then raise exception 'Invalid task responses'; end if;

  select c.id,c.workspace_id,c.published_snapshot,c.published_revision into cid,wid,snapshot,revision
  from public.campaigns c join public.workspaces w on w.id=c.workspace_id
  where w.slug=lower(trim(p_workspace_slug)) and c.published_slug=lower(trim(p_campaign_slug)) and c.status='published'
  for update of c;
  if not found then raise exception 'Campaign is not available' using errcode='42501'; end if;

  select coalesce(array_agg(distinct id order by id),'{}'::uuid[]) into valid_ids from unnest(coalesce(p_completed_task_ids,'{}'::uuid[])) id;
  fingerprint := md5(jsonb_build_object('name',trim(coalesce(p_participant_name,'')),'contact',trim(coalesce(p_participant_contact,'')),
    'tasks',valid_ids,'feedback',trim(p_feedback),'revision',p_expected_revision,'responses',p_task_responses)::text);
  select id,request_fingerprint into sub_id,existing_fingerprint from public.campaign_submissions where campaign_id=cid and request_id=p_request_id;
  if found then
    if existing_fingerprint <> fingerprint then raise exception 'This request was already submitted'; end if;
    return sub_id;
  end if;
  if exists(select 1 from public.campaigns where id=cid and
    (responses_paused or (starts_at is not null and starts_at>clock_timestamp()) or (ends_at is not null and ends_at<=clock_timestamp()))) then
    raise exception 'Campaign is not accepting responses'; end if;
  if (select count(*) from public.campaign_submissions where campaign_id=cid)>=(select response_limit from public.campaigns where id=cid) then raise exception 'Campaign response limit reached'; end if;
  if revision <> p_expected_revision then raise exception 'Campaign version changed. Reload the page before submitting'; end if;
  if exists(select 1 from unnest(valid_ids) id where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id'=id::text))
    or exists(select 1 from jsonb_object_keys(p_task_responses) key where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id'=key)) then
    raise exception 'Invalid campaign task';
  end if;
  if exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where (t->>'required')::boolean and not ((t->>'id')::uuid=any(valid_ids))) then
    raise exception 'Complete all required tasks before submitting';
  end if;
  -- Database-side limits apply even if a caller bypasses the Next.js form.
  if (select count(*) from public.campaign_submissions where campaign_id=cid and created_at > now()-interval '1 minute') >= 20 then
    raise exception 'Campaign is receiving too many responses. Please try again in a minute' using errcode='P0001';
  end if;
  if (select count(*) from public.campaign_submissions where campaign_id=cid) >= 10000 then
    raise exception 'Campaign response limit reached';
  end if;
  insert into public.campaign_submissions(campaign_id,workspace_id,participant_name,participant_contact,completed_task_ids,feedback,
    campaign_revision,task_snapshot,request_id,request_fingerprint,task_responses,consent_at)
  values(cid,wid,trim(coalesce(p_participant_name,'')),trim(coalesce(p_participant_contact,'')),valid_ids,trim(p_feedback),
    revision,snapshot->'tasks',p_request_id,fingerprint,p_task_responses,now()) returning id into sub_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(wid,null,'campaign.submission',cid);
  return sub_id;
end; $$;
revoke all on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean) from public;
grant execute on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean) to anon,authenticated;


revoke all on function public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer),public.duplicate_campaign(uuid,uuid,text,text,uuid) from public,anon;
grant execute on function public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer),public.duplicate_campaign(uuid,uuid,text,text,uuid) to authenticated;
create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('schema_version',10,'campaign_operations',to_regprocedure('public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer)') is not null,'audience_insights',to_regprocedure('public.workspace_campaign_insights(uuid)') is not null,'platform_admin_pipeline',exists(select 1 from information_schema.tables where table_schema='private' and table_name='platform_admins'),'ai_draft_pipeline',exists(select 1 from information_schema.tables where table_schema='public' and table_name='ai_draft_requests'),'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null
      and to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text)') is null,
    'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;
commit;

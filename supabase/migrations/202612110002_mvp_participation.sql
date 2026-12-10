begin;
alter table public.campaign_submissions add column request_id uuid;
alter table public.campaign_submissions add column request_fingerprint text;
alter table public.campaign_submissions add column task_responses jsonb not null default '{}';
alter table public.campaign_submissions add column consent_at timestamptz;
create unique index campaign_submission_request on public.campaign_submissions(campaign_id,request_id) where request_id is not null;
create index campaign_response_review on public.campaign_submissions(campaign_id,review_status,created_at desc,id desc);
create index campaign_response_workspace on public.campaign_submissions(workspace_id,campaign_id);

-- Replace the old public write entry point; callers cannot bypass the new boundaries.
drop function public.submit_campaign_entry(text,text,text,text,uuid[],text);
create function public.submit_campaign_entry(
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

-- Read-only deployment diagnosis: no accounts, contacts, counts or secrets.
create function public.campaign_response_stats(p_workspace_id uuid,p_campaign_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id) then raise exception 'Access denied' using errcode='42501'; end if;
  if not exists(select 1 from public.campaigns where id=p_campaign_id and workspace_id=p_workspace_id) then raise exception 'Campaign not found' using errcode='42501'; end if;
  return (select jsonb_build_object('total',count(*),'new',count(*) filter(where review_status='new'),
    'reviewed',count(*) filter(where review_status='reviewed'),'needs_followup',count(*) filter(where review_status='needs_followup'))
    from public.campaign_submissions where campaign_id=p_campaign_id and workspace_id=p_workspace_id);
end; $$;
revoke all on function public.campaign_response_stats(uuid,uuid) from public,anon;
grant execute on function public.campaign_response_stats(uuid,uuid) to authenticated;

create function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('schema_version',6,'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null
      and to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text)') is null,
    'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;
revoke all on function public.mvp_readiness() from public;
grant execute on function public.mvp_readiness() to anon,authenticated;

create function public.workspace_campaign_response_counts(p_workspace_id uuid)
returns table(campaign_id uuid,response_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id) then raise exception 'Access denied' using errcode='42501'; end if;
  return query select s.campaign_id,count(*) from public.campaign_submissions s where s.workspace_id=p_workspace_id group by s.campaign_id;
end; $$;
revoke all on function public.workspace_campaign_response_counts(uuid) from public,anon;
grant execute on function public.workspace_campaign_response_counts(uuid) to authenticated;
commit;

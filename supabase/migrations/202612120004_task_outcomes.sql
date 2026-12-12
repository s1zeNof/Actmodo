begin;

alter table public.campaign_submissions
  add column if not exists task_outcomes jsonb not null default '{}';

create or replace function public.submit_campaign_entry(
  p_workspace_slug text,
  p_campaign_slug text,
  p_participant_name text,
  p_participant_contact text,
  p_completed_task_ids uuid[],
  p_feedback text,
  p_expected_revision integer,
  p_request_id uuid,
  p_task_responses jsonb,
  p_consent boolean,
  p_task_outcomes jsonb
) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  cid uuid;
  wid uuid;
  snapshot jsonb;
  revision integer;
  valid_ids uuid[];
  normalized_outcomes jsonb;
  sub_id uuid;
  existing_fingerprint text;
  fingerprint text;
begin
  if p_request_id is null or p_expected_revision is null or p_expected_revision < 1 or p_consent is distinct from true then
    raise exception 'Submission consent and request information are required';
  end if;
  if char_length(coalesce(p_participant_name, '')) > 80
    or char_length(coalesce(p_participant_contact, '')) > 160
    or char_length(trim(coalesce(p_feedback, ''))) not between 2 and 2000
    or coalesce(cardinality(p_completed_task_ids), 0) > 12
    or p_task_responses is null
    or jsonb_typeof(p_task_responses) <> 'object'
    or p_task_outcomes is null
    or jsonb_typeof(p_task_outcomes) <> 'object' then
    raise exception 'Invalid submission';
  end if;
  if (select count(*) from jsonb_each(p_task_responses)) > 12
    or exists(
      select 1 from jsonb_each(p_task_responses) entry
      where jsonb_typeof(entry.value) <> 'string' or char_length(entry.value #>> '{}') > 2000
    ) then
    raise exception 'Invalid task responses';
  end if;
  if (select count(*) from jsonb_each(p_task_outcomes)) > 12
    or exists(
      select 1 from jsonb_each(p_task_outcomes) entry
      where jsonb_typeof(entry.value) <> 'string'
        or (entry.value #>> '{}') not in ('done', 'stuck', 'skipped')
    ) then
    raise exception 'Invalid task outcomes';
  end if;

  select c.id, c.workspace_id, c.published_snapshot, c.published_revision
  into cid, wid, snapshot, revision
  from public.campaigns c
  join public.workspaces w on w.id = c.workspace_id
  where w.status = 'active'
    and w.slug = lower(trim(p_workspace_slug))
    and c.published_slug = lower(trim(p_campaign_slug))
    and c.status = 'published'
  for update of c;
  if not found then
    raise exception 'Campaign is not available' using errcode = '42501';
  end if;

  if exists(
      select 1 from unnest(coalesce(p_completed_task_ids, '{}'::uuid[])) id
      where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id' = id::text)
    )
    or exists(
      select 1 from jsonb_object_keys(p_task_responses) key
      where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id' = key)
    )
    or exists(
      select 1 from jsonb_object_keys(p_task_outcomes) key
      where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id' = key)
    ) then
    raise exception 'Invalid campaign task';
  end if;

  -- Merge completed_task_ids and task_outcomes='done', excluding tasks explicitly marked stuck/skipped.
  select coalesce(array_agg(distinct id order by id), '{}'::uuid[])
  into valid_ids
  from (
    select id
    from unnest(coalesce(p_completed_task_ids, '{}'::uuid[])) as id
    where coalesce(p_task_outcomes ->> id::text, 'done') = 'done'
    union
    select (entry.key)::uuid as id
    from jsonb_each_text(p_task_outcomes) as entry
    where entry.value = 'done'
  ) merged;

  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
  into normalized_outcomes
  from (
    select id::text as k, 'done'::text as v from unnest(valid_ids) as id
    union
    select entry.key as k, entry.value as v
    from jsonb_each_text(p_task_outcomes) as entry
    where entry.value in ('stuck', 'skipped')
  ) all_outcomes;

  fingerprint := md5(jsonb_build_object(
    'name', trim(coalesce(p_participant_name, '')),
    'contact', trim(coalesce(p_participant_contact, '')),
    'tasks', valid_ids,
    'outcomes', normalized_outcomes,
    'feedback', trim(p_feedback),
    'revision', p_expected_revision,
    'responses', p_task_responses
  )::text);

  select id, request_fingerprint into sub_id, existing_fingerprint
  from public.campaign_submissions
  where campaign_id = cid and request_id = p_request_id;
  if found then
    if existing_fingerprint <> fingerprint then
      raise exception 'This request was already submitted';
    end if;
    return sub_id;
  end if;

  if exists(
    select 1 from public.campaigns
    where id = cid and (
      responses_paused
      or (starts_at is not null and starts_at > clock_timestamp())
      or (ends_at is not null and ends_at <= clock_timestamp())
    )
  ) then
    raise exception 'Campaign is not accepting responses';
  end if;
  if (select count(*) from public.campaign_submissions where campaign_id = cid) >= (select response_limit from public.campaigns where id = cid) then
    raise exception 'Campaign response limit reached';
  end if;
  if revision <> p_expected_revision then
    raise exception 'Campaign version changed. Reload the page before submitting';
  end if;

  -- Every required task must be either Done OR honestly reported as Got stuck with a brief note (>= 2 chars).
  if exists(
    select 1
    from jsonb_array_elements(snapshot->'tasks') t
    where (t->>'required')::boolean
      and not ((t->>'id')::uuid = any(valid_ids))
      and not (
        coalesce(normalized_outcomes ->> (t->>'id'), '') = 'stuck'
        and char_length(trim(coalesce(p_task_responses ->> (t->>'id'), ''))) >= 2
      )
  ) then
    raise exception 'Complete all required tasks or report where you got stuck before submitting';
  end if;

  if (select count(*) from public.campaign_submissions where campaign_id = cid and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Campaign is receiving too many responses. Please try again in a minute' using errcode = 'P0001';
  end if;
  if (select count(*) from public.campaign_submissions where campaign_id = cid) >= 10000 then
    raise exception 'Campaign response limit reached';
  end if;

  insert into public.campaign_submissions(
    campaign_id, workspace_id, participant_name, participant_contact,
    completed_task_ids, feedback, campaign_revision, task_snapshot,
    request_id, request_fingerprint, task_responses, task_outcomes, consent_at
  )
  values(
    cid, wid, trim(coalesce(p_participant_name, '')), trim(coalesce(p_participant_contact, '')),
    valid_ids, trim(p_feedback), revision, snapshot->'tasks',
    p_request_id, fingerprint, p_task_responses, normalized_outcomes, now()
  )
  returning id into sub_id;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(wid, null, 'campaign.submission', cid);

  return sub_id;
end; $$;

-- Preserve 10-argument signature for backwards compatibility.
create or replace function public.submit_campaign_entry(
  p_workspace_slug text,
  p_campaign_slug text,
  p_participant_name text,
  p_participant_contact text,
  p_completed_task_ids uuid[],
  p_feedback text,
  p_expected_revision integer,
  p_request_id uuid,
  p_task_responses jsonb,
  p_consent boolean
) returns uuid
language sql security definer set search_path='' as $$
  select public.submit_campaign_entry(
    p_workspace_slug,
    p_campaign_slug,
    p_participant_name,
    p_participant_contact,
    p_completed_task_ids,
    p_feedback,
    p_expected_revision,
    p_request_id,
    p_task_responses,
    p_consent,
    '{}'::jsonb
  );
$$;

revoke all on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean,jsonb) from public;
grant execute on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean,jsonb) to anon,authenticated;
revoke all on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean) from public;
grant execute on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean) to anon,authenticated;

create or replace function public.workspace_campaign_insights_filtered(
  p_workspace_id uuid,
  p_days integer default 30,
  p_campaign_id uuid default null,
  p_from_date date default null,
  p_to_date date default null
) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_from date;
  v_to date;
  v_days integer;
  v_prev_from date;
  v_prev_to date;
  result jsonb;
begin
  if not private.has_role(p_workspace_id) then
    raise exception 'Access denied' using errcode='42501';
  end if;

  if p_from_date is not null and p_to_date is not null then
    if p_from_date > p_to_date or (p_to_date - p_from_date) > 364 then
      raise exception 'Invalid date range';
    end if;
    v_from := p_from_date;
    v_to := p_to_date;
    v_days := (v_to - v_from) + 1;
  else
    v_days := case when p_days in (7, 14, 30, 90) then p_days else 30 end;
    v_to := (now() at time zone 'UTC')::date;
    v_from := v_to - (v_days - 1);
  end if;

  v_prev_to := v_from - 1;
  v_prev_from := v_prev_to - (v_days - 1);

  with responses as (
    select *
    from public.campaign_submissions
    where workspace_id = p_workspace_id
      and (created_at at time zone 'UTC')::date between v_from and v_to
      and (p_campaign_id is null or campaign_id = p_campaign_id)
  ),
  prev_responses as (
    select id, campaign_id, created_at
    from public.campaign_submissions
    where workspace_id = p_workspace_id
      and (created_at at time zone 'UTC')::date between v_prev_from and v_prev_to
      and (p_campaign_id is null or campaign_id = p_campaign_id)
  ),
  campaign_options as (
    select id, title, status
    from public.campaigns
    where workspace_id = p_workspace_id
    order by created_at desc, id
    limit 100
  ),
  prev_by_campaign as (
    select campaign_id, count(*) as prev_responses
    from prev_responses
    group by campaign_id
  ),
  campaign_rows as (
    select
      c.id,
      c.title,
      c.status,
      count(s.id) as responses,
      count(s.id) filter (where s.review_status = 'new') as new_responses,
      count(s.id) filter (where s.review_status = 'reviewed') as reviewed,
      count(s.id) filter (where s.review_status = 'needs_followup') as followup,
      coalesce(p.prev_responses, 0) as prev_responses,
      max(s.created_at) as last_response
    from public.campaigns c
    left join responses s on s.campaign_id = c.id
    left join prev_by_campaign p on p.campaign_id = c.id
    where c.workspace_id = p_workspace_id
      and (p_campaign_id is null or c.id = p_campaign_id)
    group by c.id, p.prev_responses
    order by max(s.created_at) desc nulls last, count(s.id) desc, c.id
    limit 100
  ),
  days as (
    select
      (v_from + idx) as day,
      (v_prev_from + idx) as prev_day
    from generate_series(0, v_days - 1) as idx
  ),
  cur_daily as (
    select (created_at at time zone 'UTC')::date as day, count(*) as responses
    from responses
    group by 1
  ),
  prev_daily as (
    select (created_at at time zone 'UTC')::date as day, count(*) as responses
    from prev_responses
    group by 1
  ),
  daily as (
    select
      d.day,
      coalesce(c.responses, 0) as responses,
      coalesce(p.responses, 0) as prev_responses
    from days d
    left join cur_daily c on c.day = d.day
    left join prev_daily p on p.day = d.prev_day
    order by d.day
  ),
  tasks as (
    select
      s.campaign_id,
      c.title as campaign_title,
      s.campaign_revision,
      t->>'id' as task_id,
      t->>'title' as title,
      count(*) as submissions,
      count(*) filter (where (t->>'id')::uuid = any(s.completed_task_ids)) as completed,
      count(*) filter (where coalesce(s.task_outcomes ->> (t->>'id'), '') = 'stuck') as stuck,
      count(*) filter (where coalesce(s.task_outcomes ->> (t->>'id'), '') = 'skipped') as skipped,
      count(*) filter (where s.review_status = 'new') as new_responses,
      count(*) filter (where s.review_status = 'reviewed') as reviewed,
      count(*) filter (where s.review_status = 'needs_followup') as followup
    from responses s
    join public.campaigns c on c.id = s.campaign_id
    cross join lateral jsonb_array_elements(s.task_snapshot) t
    group by s.campaign_id, c.title, s.campaign_revision, t->>'id', t->>'title'
    order by s.campaign_id, s.campaign_revision desc, t->>'id'
    limit 200
  )
  select jsonb_build_object(
    'range', jsonb_build_object(
      'from_date', v_from,
      'to_date', v_to,
      'days', v_days,
      'prev_from_date', v_prev_from,
      'prev_to_date', v_prev_to,
      'campaign_id', p_campaign_id
    ),
    'summary', (
      select jsonb_build_object(
        'responses', count(*),
        'new_responses', count(*) filter (where review_status = 'new'),
        'reviewed', count(*) filter (where review_status = 'reviewed'),
        'followup', count(*) filter (where review_status = 'needs_followup'),
        'prev_responses', (select count(*) from prev_responses)
      )
      from responses
    ),
    'campaign_count', (
      select count(*)
      from public.campaigns
      where workspace_id = p_workspace_id
        and (p_campaign_id is null or id = p_campaign_id)
    ),
    'campaign_options', (select coalesce(jsonb_agg(to_jsonb(campaign_options)), '[]') from campaign_options),
    'campaigns', (select coalesce(jsonb_agg(to_jsonb(campaign_rows)), '[]') from campaign_rows),
    'daily', (select coalesce(jsonb_agg(to_jsonb(daily)), '[]') from daily),
    'tasks', (select coalesce(jsonb_agg(to_jsonb(tasks)), '[]') from tasks)
  ) into result;

  return result;
end; $$;

create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'schema_version', 14,
    'task_outcomes', exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaign_submissions' and column_name='task_outcomes'),
    'insights_analytics', to_regprocedure('public.workspace_campaign_insights_filtered(uuid,integer,uuid,date,date)') is not null,
    'account_controls', to_regprocedure('public.admin_set_account_status(uuid,text,text)') is not null,
    'admin_control_plane', to_regprocedure('public.admin_update_workspace(uuid,text,boolean,integer,integer,integer,integer,text)') is not null,
    'campaign_operations', to_regprocedure('public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer)') is not null,
    'audience_insights', to_regprocedure('public.workspace_campaign_insights(uuid)') is not null,
    'platform_admin_pipeline', exists(select 1 from private.platform_admins where enabled),
    'ai_draft_pipeline', exists(select 1 from public.ai_draft_requests),
    'campaign_snapshots', exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards', to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null,
    'logo_bucket', exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled', not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity)
  );
$$;

commit;

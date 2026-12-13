begin;

-- Migration 20: Refine with AI + P2.6b Proof of Action, Bug Report & Block-level Insights

-- 1. Expand campaign_tasks.kind to support Proof of Action and structured Bug Report blocks
alter table public.campaign_tasks
  drop constraint if exists campaign_tasks_kind_check;

alter table public.campaign_tasks
  add constraint campaign_tasks_kind_check
  check (kind in (
    'learn', 'test', 'action', 'feedback',
    'quiz', 'poll', 'rating',
    'proof', 'bug_report'
  ));

-- 2. Add failed-attempt abuse guard to begin_campaign_generation (keeps auto-refund safe)
create or replace function public.begin_campaign_generation(
  p_workspace_id uuid,
  p_project_id uuid,
  p_request_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  existing public.ai_draft_requests;
  reserved_event_id bigint;
begin
  if p_request_id is null or not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  perform 1 from public.workspaces where id = p_workspace_id for update;
  if not exists(select 1 from public.projects where id = p_project_id and workspace_id = p_workspace_id) then
    raise exception 'Project not found' using errcode = '42501';
  end if;
  select * into existing from public.ai_draft_requests where id = p_request_id;
  if found then
    if existing.workspace_id <> p_workspace_id or existing.project_id <> p_project_id or existing.created_by <> auth.uid() then
      raise exception 'Access denied' using errcode = '42501';
    end if;
    return jsonb_build_object('started', false, 'status', existing.status, 'campaign_id', existing.campaign_id);
  end if;
  if not exists(select 1 from public.workspace_features where workspace_id = p_workspace_id and feature_key = 'ai_campaigns' and enabled) then
    raise exception 'AI generation is not enabled for this workspace';
  end if;
  if (
    select count(*) from public.ai_draft_requests
    where workspace_id = p_workspace_id
      and status = 'failed'
      and created_at > now() - interval '5 minutes'
  ) >= 8 then
    raise exception 'Too many failed AI attempts. Wait a few minutes before trying again.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.campaigns where workspace_id = p_workspace_id) >= 25 then
    raise exception 'Campaign limit reached';
  end if;
  if not public.reserve_ai_budget(p_workspace_id, 'ai_campaigns', 1) then
    raise exception 'AI request allowance exhausted';
  end if;
  select id into reserved_event_id
  from public.usage_events
  where workspace_id = p_workspace_id and actor_id = auth.uid() and feature_key = 'ai_campaigns'
  order by id desc
  limit 1;
  insert into public.ai_draft_requests(id, workspace_id, project_id, created_by, usage_event_id)
  values(p_request_id, p_workspace_id, p_project_id, auth.uid(), reserved_event_id);
  return jsonb_build_object('started', true, 'status', 'reserved');
end; $$;

-- 3. Refine with AI reservation & completion RPCs (updates existing draft only; never alters published_snapshot)
create or replace function public.begin_campaign_refinement(
  p_workspace_id uuid,
  p_campaign_id uuid,
  p_request_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  existing public.ai_draft_requests;
  v_project_id uuid;
  reserved_event_id bigint;
begin
  if p_request_id is null or not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  perform 1 from public.workspaces where id = p_workspace_id for update;
  select project_id into v_project_id
  from public.campaigns
  where id = p_campaign_id and workspace_id = p_workspace_id;
  if not found then
    raise exception 'Campaign not found' using errcode = '42501';
  end if;

  select * into existing from public.ai_draft_requests where id = p_request_id;
  if found then
    if existing.workspace_id <> p_workspace_id or existing.campaign_id <> p_campaign_id or existing.created_by <> auth.uid() then
      raise exception 'Access denied' using errcode = '42501';
    end if;
    return jsonb_build_object('started', false, 'status', existing.status, 'campaign_id', existing.campaign_id);
  end if;

  if not exists(select 1 from public.workspace_features where workspace_id = p_workspace_id and feature_key = 'ai_campaigns' and enabled) then
    raise exception 'AI generation is not enabled for this workspace';
  end if;
  if (
    select count(*) from public.ai_draft_requests
    where workspace_id = p_workspace_id
      and status = 'failed'
      and created_at > now() - interval '5 minutes'
  ) >= 8 then
    raise exception 'Too many failed AI attempts. Wait a few minutes before trying again.' using errcode = 'P0001';
  end if;
  if not public.reserve_ai_budget(p_workspace_id, 'ai_campaigns', 1) then
    raise exception 'AI request allowance exhausted';
  end if;

  select id into reserved_event_id
  from public.usage_events
  where workspace_id = p_workspace_id and actor_id = auth.uid() and feature_key = 'ai_campaigns'
  order by id desc
  limit 1;

  insert into public.ai_draft_requests(id, workspace_id, project_id, campaign_id, created_by, usage_event_id)
  values(p_request_id, p_workspace_id, v_project_id, p_campaign_id, auth.uid(), reserved_event_id);

  return jsonb_build_object('started', true, 'status', 'reserved', 'project_id', v_project_id);
end; $$;

create or replace function public.complete_campaign_refinement(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  request public.ai_draft_requests;
begin
  select * into request from public.ai_draft_requests where id = p_request_id for update;
  if not found or request.created_by <> auth.uid() or not private.has_role(request.workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if request.status = 'reserved' then
    update public.ai_draft_requests
    set status = 'completed'
    where id = p_request_id;
    insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
    values(request.workspace_id, auth.uid(), 'campaign.ai_refined', request.campaign_id);
  end if;
end; $$;

revoke all on function public.begin_campaign_refinement(uuid, uuid, uuid) from public, anon;
grant execute on function public.begin_campaign_refinement(uuid, uuid, uuid) to authenticated;
revoke all on function public.complete_campaign_refinement(uuid) from public, anon;
grant execute on function public.complete_campaign_refinement(uuid) to authenticated;

-- 4. Block-level Insights RPC (Quiz accuracy, Poll votes, Rating averages, Proof & Bug Report metrics)
create or replace function public.workspace_block_insights(
  p_workspace_id uuid,
  p_days integer default 30,
  p_campaign_id uuid default null,
  p_from_date date default null,
  p_to_date date default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_to date;
  v_from date;
  v_days integer;
  v_result jsonb;
begin
  if not private.has_role(p_workspace_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  if p_from_date is not null and p_to_date is not null and p_from_date <= p_to_date then
    v_from := p_from_date;
    v_to := p_to_date;
    v_days := greatest(1, least(365, (v_to - v_from) + 1));
  else
    v_days := greatest(1, least(365, coalesce(p_days, 30)));
    v_to := (now() at time zone 'utc')::date;
    v_from := v_to - (v_days - 1);
  end if;

  with filtered_subs as (
    select
      s.id,
      s.campaign_id,
      c.title as campaign_title,
      s.campaign_revision,
      s.task_snapshot,
      coalesce(s.task_responses, '{}'::jsonb) as task_responses,
      coalesce(s.task_outcomes, '{}'::jsonb) as task_outcomes
    from public.campaign_submissions s
    join public.campaigns c on c.id = s.campaign_id
    where s.workspace_id = p_workspace_id
      and s.consent_at is not null
      and (s.created_at at time zone 'utc')::date between v_from and v_to
      and (p_campaign_id is null or s.campaign_id = p_campaign_id)
  ),
  task_rows as (
    select
      fs.campaign_id,
      fs.campaign_title,
      fs.campaign_revision,
      t->>'id' as task_id,
      coalesce(t->>'kind', 'action') as kind,
      coalesce(t->>'title', 'Untitled step') as title,
      coalesce((t->>'position')::integer, 0) as position,
      coalesce(t->'config', '{}'::jsonb) as config,
      fs.task_responses ->> (t->>'id') as response_text,
      coalesce(fs.task_outcomes ->> (t->>'id'), '') as outcome
    from filtered_subs fs
    cross join lateral jsonb_array_elements(coalesce(fs.task_snapshot, '[]'::jsonb)) as t
    where coalesce(t->>'kind', '') in ('quiz', 'poll', 'rating', 'proof', 'bug_report')
  ),
  parsed_rows as (
    select
      campaign_id,
      campaign_title,
      campaign_revision,
      task_id,
      kind,
      title,
      position,
      config,
      response_text,
      outcome,
      case
        when kind = 'quiz' and response_text ~* '^Quiz( answer)?:' then true
        else false
      end as is_quiz_attempt,
      case
        when kind = 'quiz' and response_text ~* '\(correct\)$' then true
        else false
      end as is_quiz_correct,
      case
        when kind = 'quiz' and response_text ~* '^Quiz( answer)?:\s*' then
          btrim(regexp_replace(regexp_replace(response_text, '^Quiz( answer)?:\s*', '', 'i'), '\s*\((correct|incorrect)\)$', '', 'i'))
        when kind = 'poll' and response_text ~* '^Poll( vote)?:\s*' then
          btrim(regexp_replace(response_text, '^Poll( vote)?:\s*', '', 'i'))
        else null
      end as choice_label,
      case
        when kind = 'rating' and response_text ~* '^Rating:\s*[0-9]+/[0-9]+' then
          (regexp_match(response_text, '^Rating:\s*([0-9]+)/([0-9]+)', 'i'))[1]::numeric
        else null
      end as rating_value,
      case
        when kind = 'rating' and response_text ~* '^Rating:\s*[0-9]+/[0-9]+' then
          (regexp_match(response_text, '^Rating:\s*([0-9]+)/([0-9]+)', 'i'))[2]::integer
        when (config->>'scale') ~ '^(5|10)$' then (config->>'scale')::integer
        else 5
      end as rating_scale,
      case
        when kind = 'bug_report' and response_text ~* '^Bug report \[(low|medium|high|critical|none)\]' then
          lower((regexp_match(response_text, '^Bug report \[(low|medium|high|critical|none)\]', 'i'))[1])
        else null
      end as bug_severity
    from task_rows
  ),
  choice_agg as (
    select
      campaign_id, campaign_revision, task_id,
      jsonb_object_agg(choice_label, cnt) as option_counts
    from (
      select campaign_id, campaign_revision, task_id, choice_label, count(*)::integer as cnt
      from parsed_rows
      where choice_label is not null and choice_label <> ''
      group by 1, 2, 3, 4
    ) x
    group by 1, 2, 3
  ),
  rating_agg as (
    select
      campaign_id, campaign_revision, task_id,
      jsonb_object_agg(rating_value::text, cnt) as distribution
    from (
      select campaign_id, campaign_revision, task_id, rating_value, count(*)::integer as cnt
      from parsed_rows
      where rating_value is not null
      group by 1, 2, 3, 4
    ) x
    group by 1, 2, 3
  ),
  severity_agg as (
    select
      campaign_id, campaign_revision, task_id,
      jsonb_object_agg(bug_severity, cnt) as severity_counts
    from (
      select campaign_id, campaign_revision, task_id, bug_severity, count(*)::integer as cnt
      from parsed_rows
      where bug_severity is not null
      group by 1, 2, 3, 4
    ) x
    group by 1, 2, 3
  ),
  grouped as (
    select
      pr.campaign_id,
      max(pr.campaign_title) as campaign_title,
      pr.campaign_revision,
      pr.task_id,
      max(pr.kind) as kind,
      max(pr.title) as title,
      min(pr.position) as position,
      count(*)::integer as total_submissions,
      count(*) filter (where pr.outcome = 'done')::integer as done_count,
      count(*) filter (where pr.outcome = 'stuck')::integer as stuck_count,
      count(*) filter (where pr.is_quiz_attempt)::integer as quiz_attempts,
      count(*) filter (where pr.is_quiz_correct)::integer as quiz_correct,
      count(*) filter (where pr.kind = 'poll' and pr.choice_label is not null)::integer as poll_votes,
      count(*) filter (where pr.rating_value is not null)::integer as rating_count,
      round(avg(pr.rating_value), 2) as rating_avg,
      max(pr.rating_scale)::integer as rating_scale,
      count(*) filter (where pr.kind = 'proof' and coalesce(btrim(pr.response_text), '') <> '')::integer as proof_count,
      count(*) filter (where pr.kind = 'bug_report' and coalesce(btrim(pr.response_text), '') <> '')::integer as bug_count,
      coalesce(ca.option_counts, '{}'::jsonb) as option_counts,
      coalesce(ra.distribution, '{}'::jsonb) as rating_distribution,
      coalesce(sa.severity_counts, '{}'::jsonb) as severity_counts
    from parsed_rows pr
    left join choice_agg ca
      on ca.campaign_id = pr.campaign_id and ca.campaign_revision = pr.campaign_revision and ca.task_id = pr.task_id
    left join rating_agg ra
      on ra.campaign_id = pr.campaign_id and ra.campaign_revision = pr.campaign_revision and ra.task_id = pr.task_id
    left join severity_agg sa
      on sa.campaign_id = pr.campaign_id and sa.campaign_revision = pr.campaign_revision and sa.task_id = pr.task_id
    group by pr.campaign_id, pr.campaign_revision, pr.task_id, ca.option_counts, ra.distribution, sa.severity_counts
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'campaign_id', g.campaign_id,
        'campaign_title', g.campaign_title,
        'campaign_revision', g.campaign_revision,
        'task_id', g.task_id,
        'kind', g.kind,
        'title', g.title,
        'total_submissions', g.total_submissions,
        'done_count', g.done_count,
        'stuck_count', g.stuck_count,
        'quiz_attempts', g.quiz_attempts,
        'quiz_correct', g.quiz_correct,
        'quiz_accuracy_pct', case when g.quiz_attempts > 0 then round((g.quiz_correct::numeric / g.quiz_attempts) * 100)::integer else 0 end,
        'poll_votes', g.poll_votes,
        'option_counts', g.option_counts,
        'rating_count', g.rating_count,
        'rating_avg', g.rating_avg,
        'rating_scale', g.rating_scale,
        'rating_distribution', g.rating_distribution,
        'proof_count', g.proof_count,
        'bug_count', g.bug_count,
        'severity_counts', g.severity_counts
      )
      order by g.campaign_title, g.campaign_revision desc, g.position
    ),
    '[]'::jsonb
  ) into v_result
  from grouped g;

  return jsonb_build_object(
    'from_date', v_from,
    'to_date', v_to,
    'blocks', v_result
  );
end; $$;

revoke all on function public.workspace_block_insights(uuid, integer, uuid, date, date) from public, anon;
grant execute on function public.workspace_block_insights(uuid, integer, uuid, date, date) to authenticated;

-- 5. Update mvp_readiness() to schema_version 20 preserving all prior flags
create or replace function public.mvp_readiness() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return jsonb_build_object(
    'schema_version', 20,
    'early_access_table', to_regclass('private.early_access') is not null,
    'campaigns_table', to_regclass('public.campaigns') is not null,
    'published_snapshot_column', exists(
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'campaigns' and column_name = 'published_snapshot'
    ),
    'campaign_theme_column', exists(
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'campaigns' and column_name = 'theme_config'
    ),
    'task_config_column', exists(
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'campaign_tasks' and column_name = 'config'
    ),
    'submission_consent_column', exists(
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'campaign_submissions' and column_name = 'consent_at'
    ),
    'submission_outcomes_column', exists(
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'campaign_submissions' and column_name = 'task_outcomes'
    ),
    'ai_draft_requests_table', to_regclass('public.ai_draft_requests') is not null,
    'ai_refinement', to_regprocedure('public.begin_campaign_refinement(uuid,uuid,uuid)') is not null,
    'block_insights', to_regprocedure('public.workspace_block_insights(uuid,integer,uuid,date,date)') is not null,
    'platform_admins_table', to_regclass('private.platform_admins') is not null,
    'account_deletion_requests_table', to_regclass('public.account_deletion_requests') is not null,
    'workspace_logos_bucket', exists(select 1 from storage.buckets where id = 'workspace-logos'),
    'user_avatars_bucket', exists(select 1 from storage.buckets where id = 'user-avatars'),
    'profile_username_column', exists(
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'username'
    ),
    'rls_enabled', coalesce((
      select bool_and(c.relrowsecurity) from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname in (
        'profiles','workspaces','workspace_memberships','projects','campaigns',
        'campaign_tasks','campaign_submissions','ai_draft_requests','account_deletion_requests'
      )
    ), false)
  );
end;
$$;
revoke all on function public.mvp_readiness() from public;
grant execute on function public.mvp_readiness() to anon, authenticated;

commit;

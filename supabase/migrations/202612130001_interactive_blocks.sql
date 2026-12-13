begin;

alter table public.campaigns
  drop constraint if exists campaigns_goal_check;

alter table public.campaigns
  add constraint campaigns_goal_check
  check (char_length(goal) <= 2000);

alter table public.campaign_tasks
  add column if not exists config jsonb not null default '{}';

alter table public.campaign_tasks
  drop constraint if exists campaign_tasks_kind_check;

alter table public.campaign_tasks
  add constraint campaign_tasks_kind_check
  check (kind in ('learn', 'test', 'action', 'feedback', 'quiz', 'poll', 'rating'));

-- Include task config in published snapshots.
create or replace function public.get_campaign_draft_snapshot(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'campaign', jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'slug', c.slug,
      'goal', c.goal,
      'summary', c.summary,
      'theme_config', coalesce(c.theme_config, '{}'::jsonb)
    ),
    'tasks', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', t.id,
            'position', t.position,
            'kind', t.kind,
            'title', t.title,
            'instruction', t.instruction,
            'required', t.required,
            'config', coalesce(t.config, '{}'::jsonb)
          )
          order by t.position
        )
        from public.campaign_tasks t
        where t.campaign_id = c.id
      ),
      '[]'::jsonb
    )
  )
  from public.campaigns c
  where c.id = p_id;
$$;
revoke all on function public.get_campaign_draft_snapshot(uuid) from public,anon,authenticated;

create or replace function public.create_campaign(
  p_workspace_id uuid,
  p_project_id uuid,
  p_title text,
  p_slug text,
  p_goal text default '',
  p_summary text default '',
  p_draft_source text default 'manual',
  p_tasks jsonb default '[]'::jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
  task_item jsonb;
  idx integer := 0;
  campaign_cap integer;
  brand_kit jsonb;
begin
  if not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_draft_source not in ('manual','template') then
    raise exception 'AI draft provider is not enabled' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_tasks,'[]'::jsonb)) <> 'array'
    or jsonb_array_length(coalesce(p_tasks,'[]'::jsonb)) > 25 then
    raise exception 'Invalid campaign tasks';
  end if;
  select coalesce(w.campaign_limit_override, p.campaign_limit), coalesce(w.default_theme_config, '{}'::jsonb)
  into campaign_cap, brand_kit
  from public.workspaces w
  join public.plans p on p.key = w.plan_key
  where w.id = p_workspace_id
  for update of w;
  if not found then
    raise exception 'Workspace not found' using errcode = '42501';
  end if;
  if (select count(*) from public.campaigns where workspace_id = p_workspace_id) >= campaign_cap then
    raise exception 'Campaign limit reached';
  end if;

  insert into public.campaigns(
    workspace_id, project_id, title, slug, goal, summary, draft_source, theme_config, created_by
  )
  values(
    p_workspace_id, p_project_id, trim(p_title), p_slug,
    trim(coalesce(p_goal, '')), trim(coalesce(p_summary, '')),
    p_draft_source, brand_kit, auth.uid()
  )
  returning id into cid;

  for task_item in select * from jsonb_array_elements(coalesce(p_tasks,'[]'::jsonb)) loop
    insert into public.campaign_tasks(
      campaign_id, workspace_id, position, kind, title, instruction, required, config
    )
    values(
      cid,
      p_workspace_id,
      idx,
      coalesce(nullif(task_item->>'kind',''), 'action'),
      trim(coalesce(task_item->>'title','')),
      trim(coalesce(task_item->>'instruction','')),
      coalesce((task_item->>'required')::boolean, true),
      case
        when jsonb_typeof(task_item->'config') = 'object'
          and octet_length((task_item->'config')::text) <= 4096
        then task_item->'config'
        else '{}'::jsonb
      end
    );
    idx := idx + 1;
  end loop;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.created', cid);
  return cid;
end; $$;

create or replace function public.update_campaign(
  p_workspace_id uuid,
  p_campaign_id uuid,
  p_title text,
  p_slug text,
  p_goal text default '',
  p_summary text default '',
  p_tasks jsonb default '[]'::jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_status text;
  task_item jsonb;
  idx integer := 0;
  task_count integer;
begin
  if not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_tasks, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid campaign tasks';
  end if;
  task_count := jsonb_array_length(coalesce(p_tasks, '[]'::jsonb));
  if task_count > 25 then
    raise exception 'Task limit exceeded';
  end if;

  select status into current_status
  from public.campaigns
  where id = p_campaign_id and workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'Campaign not found' using errcode = '42501';
  end if;

  update public.campaigns
  set title = trim(p_title),
      slug = p_slug,
      goal = trim(coalesce(p_goal, '')),
      summary = trim(coalesce(p_summary, '')),
      updated_at = now()
  where id = p_campaign_id and workspace_id = p_workspace_id;

  delete from public.campaign_tasks
  where campaign_id = p_campaign_id and workspace_id = p_workspace_id;

  for task_item in select * from jsonb_array_elements(coalesce(p_tasks, '[]'::jsonb)) loop
    insert into public.campaign_tasks(
      campaign_id, workspace_id, position, kind, title, instruction, required, config
    )
    values(
      p_campaign_id,
      p_workspace_id,
      idx,
      coalesce(nullif(task_item->>'kind', ''), 'action'),
      trim(coalesce(task_item->>'title', '')),
      trim(coalesce(task_item->>'instruction', '')),
      coalesce((task_item->>'required')::boolean, true),
      case
        when jsonb_typeof(task_item->'config') = 'object'
          and octet_length((task_item->'config')::text) <= 4096
        then task_item->'config'
        else '{}'::jsonb
      end
    );
    idx := idx + 1;
  end loop;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.updated', p_campaign_id);
end; $$;

-- Raise public submission task caps from 12 to 25 to match campaign task limit.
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
    or coalesce(cardinality(p_completed_task_ids), 0) > 25
    or p_task_responses is null
    or jsonb_typeof(p_task_responses) <> 'object'
    or p_task_outcomes is null
    or jsonb_typeof(p_task_outcomes) <> 'object' then
    raise exception 'Invalid submission';
  end if;
  if (select count(*) from jsonb_each(p_task_responses)) > 25
    or exists(
      select 1 from jsonb_each(p_task_responses) entry
      where jsonb_typeof(entry.value) <> 'string' or char_length(entry.value #>> '{}') > 2000
    ) then
    raise exception 'Invalid task responses';
  end if;
  if (select count(*) from jsonb_each(p_task_outcomes)) > 25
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

-- Track reserved usage_event_id so failed provider attempts automatically refund the workspace unit.
alter table public.ai_draft_requests
  add column if not exists usage_event_id bigint references public.usage_events(id) on delete set null;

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

create or replace function public.fail_campaign_generation(p_request_id uuid) returns void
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
    set status = 'failed', usage_event_id = null
    where id = p_request_id;
    if request.usage_event_id is not null then
      delete from public.usage_events where id = request.usage_event_id;
    end if;
  end if;
end; $$;

create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'schema_version', 16,
    'interactive_blocks', exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaign_tasks' and column_name='config'),
    'campaign_themes', to_regprocedure('public.set_campaign_theme(uuid,uuid,jsonb)') is not null,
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

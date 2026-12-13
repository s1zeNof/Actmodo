begin;

-- Migration 21: P2.7b Participant Profile, My Campaigns & Cross-Device Progress
-- Uses the single Supabase Auth account (auth.users + public.profiles);
-- keeps anonymous /p/... participation working and never grants Workspace access.

-- 1. Interests & expertise tags on public.profiles (private by default)
alter table public.profiles
  add column if not exists interests text[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_interests_check;
alter table public.profiles add constraint profiles_interests_check
  check(coalesce(cardinality(interests), 0) <= 8);

-- Replace update_my_profile with backwards-compatible optional p_interests parameter
drop function if exists public.update_my_profile(text, text, text, text, text);
create or replace function public.update_my_profile(
  p_display_name text,
  p_username text default null,
  p_bio text default '',
  p_language text default 'en',
  p_timezone text default 'UTC',
  p_interests text[] default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_display_name, ''));
  v_username text := nullif(lower(btrim(coalesce(p_username, ''))), '');
  v_bio text := btrim(coalesce(p_bio, ''));
  v_lang text := lower(btrim(coalesce(p_language, 'en')));
  v_tz text := btrim(coalesce(p_timezone, 'UTC'));
  v_allowed_interests constant text[] := array[
    'defi','testnets','trading','solana','evm','ai',
    'product_testing','security','nft_gaming','community','infrastructure','developer'
  ];
  v_interests text[];
begin
  if not public.has_early_access() then
    raise exception 'Early Access required' using errcode = '42501';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Display name must be between 1 and 80 characters';
  end if;
  if v_username is not null then
    if v_username !~ '^[a-z0-9][a-z0-9_-]{2,29}$' then
      raise exception 'Username must be 3-30 lowercase letters, numbers, hyphens or underscores';
    end if;
    if v_username = any(array[
      'admin','administrator','actmodo','support','help','system','root',
      'api','app','login','logout','signup','register','profile','settings',
      'workspace','workspaces','campaigns','preview','onboarding','invitations'
    ]) then
      raise exception 'This username is reserved';
    end if;
    if exists(
      select 1 from public.profiles
      where lower(username) = v_username and id <> auth.uid()
    ) then
      raise exception 'Username is already taken' using errcode = '23505';
    end if;
  end if;
  if char_length(v_bio) > 280 then
    raise exception 'Bio must be 280 characters or fewer';
  end if;
  if v_lang not in ('en', 'uk', 'es', 'de', 'fr', 'pt', 'pl', 'tr', 'ja', 'ko', 'zh') then
    raise exception 'Unsupported language';
  end if;
  if char_length(v_tz) < 1 or char_length(v_tz) > 64 then
    raise exception 'Invalid timezone';
  end if;

  if p_interests is not null then
    select coalesce(array_agg(distinct lower(btrim(tag)) order by lower(btrim(tag))), '{}'::text[])
    into v_interests
    from unnest(p_interests) as tag
    where lower(btrim(tag)) = any(v_allowed_interests);
    if coalesce(cardinality(v_interests), 0) > 8 then
      raise exception 'Select up to 8 interests';
    end if;
  end if;

  insert into public.profiles(id, display_name, username, bio, language, timezone, interests, updated_at)
  values(auth.uid(), v_name, v_username, v_bio, v_lang, v_tz, coalesce(v_interests, '{}'::text[]), now())
  on conflict(id) do update set
    display_name = excluded.display_name,
    username = excluded.username,
    bio = excluded.bio,
    language = excluded.language,
    timezone = excluded.timezone,
    interests = case when p_interests is null then public.profiles.interests else excluded.interests end,
    updated_at = now();
end;
$$;
revoke all on function public.update_my_profile(text, text, text, text, text, text[]) from public, anon;
grant execute on function public.update_my_profile(text, text, text, text, text, text[]) to authenticated;

-- 2. Optional participant_user_id on campaign_submissions (nullable for anonymous participation)
alter table public.campaign_submissions
  add column if not exists participant_user_id uuid references auth.users(id) on delete set null;

create index if not exists campaign_submissions_participant_user_idx
  on public.campaign_submissions(participant_user_id, created_at desc)
  where participant_user_id is not null;

-- 3. Cross-device saved campaign progress table (strictly user-scoped RLS)
create table if not exists public.participant_campaign_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  campaign_revision integer not null check(campaign_revision >= 1),
  outcomes jsonb not null default '{}',
  notes jsonb not null default '{}',
  interactive_answers jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key(user_id, campaign_id)
);

create index if not exists participant_campaign_progress_user_idx
  on public.participant_campaign_progress(user_id, updated_at desc);

alter table public.participant_campaign_progress enable row level security;
revoke all on public.participant_campaign_progress from public, anon, authenticated;
grant select on public.participant_campaign_progress to authenticated;

drop policy if exists own_progress_read on public.participant_campaign_progress;
create policy own_progress_read on public.participant_campaign_progress
  for select to authenticated
  using (user_id = auth.uid() and public.has_early_access());

-- 4. Update submit_campaign_entry to stamp auth.uid() when signed in & clear saved progress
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
language plpgsql security definer set search_path = '' as $$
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
  actor_uid uuid := auth.uid();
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
    campaign_id, workspace_id, participant_user_id, participant_name, participant_contact,
    completed_task_ids, feedback, campaign_revision, task_snapshot,
    request_id, request_fingerprint, task_responses, task_outcomes, consent_at
  )
  values(
    cid, wid, actor_uid, trim(coalesce(p_participant_name, '')), trim(coalesce(p_participant_contact, '')),
    valid_ids, trim(p_feedback), revision, snapshot->'tasks',
    p_request_id, fingerprint, p_task_responses, normalized_outcomes, now()
  )
  returning id into sub_id;

  if actor_uid is not null then
    delete from public.participant_campaign_progress
    where user_id = actor_uid and campaign_id = cid;
  end if;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(wid, null, 'campaign.submission', cid);

  return sub_id;
end; $$;
revoke all on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean,jsonb) from public;
grant execute on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean,jsonb) to anon, authenticated;

-- 5. Cross-device progress RPCs (strictly scoped to auth.uid())
create or replace function public.save_my_campaign_progress(
  p_workspace_slug text,
  p_campaign_slug text,
  p_revision integer,
  p_outcomes jsonb default '{}'::jsonb,
  p_notes jsonb default '{}'::jsonb,
  p_interactive_answers jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
  rev integer;
begin
  if auth.uid() is null or not public.has_early_access() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_outcomes, '{}'::jsonb)) <> 'object'
    or jsonb_typeof(coalesce(p_notes, '{}'::jsonb)) <> 'object'
    or jsonb_typeof(coalesce(p_interactive_answers, '{}'::jsonb)) <> 'object'
    or octet_length(coalesce(p_outcomes, '{}'::jsonb)::text) > 4096
    or octet_length(coalesce(p_notes, '{}'::jsonb)::text) > 16384
    or octet_length(coalesce(p_interactive_answers, '{}'::jsonb)::text) > 16384 then
    raise exception 'Invalid progress payload';
  end if;

  select c.id, c.published_revision
  into cid, rev
  from public.campaigns c
  join public.workspaces w on w.id = c.workspace_id
  where w.status = 'active'
    and w.slug = lower(trim(p_workspace_slug))
    and c.published_slug = lower(trim(p_campaign_slug))
    and c.status = 'published';
  if not found or rev <> p_revision then
    return;
  end if;

  insert into public.participant_campaign_progress(
    user_id, campaign_id, campaign_revision, outcomes, notes, interactive_answers, updated_at
  )
  values(
    auth.uid(), cid, rev,
    coalesce(p_outcomes, '{}'::jsonb),
    coalesce(p_notes, '{}'::jsonb),
    coalesce(p_interactive_answers, '{}'::jsonb),
    now()
  )
  on conflict(user_id, campaign_id) do update set
    campaign_revision = excluded.campaign_revision,
    outcomes = excluded.outcomes,
    notes = excluded.notes,
    interactive_answers = excluded.interactive_answers,
    updated_at = now();
end; $$;

create or replace function public.get_my_campaign_progress(
  p_workspace_slug text,
  p_campaign_slug text,
  p_revision integer
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_row record;
begin
  if auth.uid() is null or not public.has_early_access() then
    return null;
  end if;
  select p.outcomes, p.notes, p.interactive_answers, p.updated_at
  into v_row
  from public.participant_campaign_progress p
  join public.campaigns c on c.id = p.campaign_id
  join public.workspaces w on w.id = c.workspace_id
  where p.user_id = auth.uid()
    and w.status = 'active'
    and w.slug = lower(trim(p_workspace_slug))
    and c.published_slug = lower(trim(p_campaign_slug))
    and c.status = 'published'
    and p.campaign_revision = p_revision;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'outcomes', v_row.outcomes,
    'notes', v_row.notes,
    'interactiveAnswers', v_row.interactive_answers,
    'updatedAt', v_row.updated_at
  );
end; $$;

create or replace function public.get_my_participant_activity() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_in_progress jsonb;
  v_completed jsonb;
  v_completed_campaigns integer := 0;
  v_in_progress_count integer := 0;
  v_total_submissions integer := 0;
  v_bug_reports integer := 0;
  v_proofs integer := 0;
begin
  if auth.uid() is null or not public.has_early_access() then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.updated_at desc), '[]'::jsonb), count(*)::integer
  into v_in_progress, v_in_progress_count
  from (
    select
      c.id as campaign_id,
      coalesce(c.published_snapshot->'campaign'->>'title', c.title) as campaign_title,
      w.name as workspace_name,
      w.slug as workspace_slug,
      c.published_slug as campaign_slug,
      p.campaign_revision as revision,
      coalesce((
        select count(*)::integer from jsonb_each_text(p.outcomes) e
        where e.value in ('done', 'stuck')
      ), 0) as steps_addressed,
      coalesce(jsonb_array_length(c.published_snapshot->'tasks'), 0) as total_steps,
      p.updated_at
    from public.participant_campaign_progress p
    join public.campaigns c on c.id = p.campaign_id
    join public.workspaces w on w.id = c.workspace_id
    where p.user_id = auth.uid()
      and w.status = 'active'
      and c.status = 'published'
      and c.published_slug is not null
    order by p.updated_at desc
    limit 25
  ) r;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
  into v_completed
  from (
    select
      s.id as submission_id,
      s.campaign_id,
      coalesce(c.published_snapshot->'campaign'->>'title', c.title) as campaign_title,
      w.name as workspace_name,
      w.slug as workspace_slug,
      c.published_slug as campaign_slug,
      s.campaign_revision as revision,
      s.review_status,
      coalesce(cardinality(s.completed_task_ids), 0) as completed_count,
      coalesce(jsonb_array_length(s.task_snapshot), 0) as total_steps,
      exists(
        select 1 from jsonb_each_text(coalesce(s.task_responses, '{}'::jsonb)) tr
        where tr.value ~* '^Bug report \[(low|medium|high|critical)\]'
      ) as has_bug_report,
      s.created_at
    from public.campaign_submissions s
    join public.campaigns c on c.id = s.campaign_id
    join public.workspaces w on w.id = s.workspace_id
    where s.participant_user_id = auth.uid()
      and s.consent_at is not null
    order by s.created_at desc
    limit 50
  ) r;

  select
    count(*)::integer,
    count(distinct s.campaign_id)::integer,
    coalesce(sum((
      select count(*) from jsonb_each_text(coalesce(s.task_responses, '{}'::jsonb)) tr
      where tr.value ~* '^Bug report \[(low|medium|high|critical)\]'
    )), 0)::integer,
    coalesce(sum((
      select count(*) from jsonb_each_text(coalesce(s.task_responses, '{}'::jsonb)) tr
      where tr.value ~* '^Proof \['
    )), 0)::integer
  into v_total_submissions, v_completed_campaigns, v_bug_reports, v_proofs
  from public.campaign_submissions s
  where s.participant_user_id = auth.uid()
    and s.consent_at is not null;

  return jsonb_build_object(
    'stats', jsonb_build_object(
      'completed_campaigns', v_completed_campaigns,
      'in_progress_campaigns', v_in_progress_count,
      'total_submissions', v_total_submissions,
      'bug_reports_submitted', v_bug_reports,
      'proofs_submitted', v_proofs
    ),
    'in_progress', v_in_progress,
    'completed', v_completed
  );
end; $$;

revoke all on function public.save_my_campaign_progress(text, text, integer, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_my_campaign_progress(text, text, integer, jsonb, jsonb, jsonb) to authenticated;
revoke all on function public.get_my_campaign_progress(text, text, integer) from public, anon;
grant execute on function public.get_my_campaign_progress(text, text, integer) to authenticated;
revoke all on function public.get_my_participant_activity() from public, anon;
grant execute on function public.get_my_participant_activity() to authenticated;

-- 6. Update mvp_readiness() to schema_version 21
create or replace function public.mvp_readiness() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return jsonb_build_object(
    'schema_version', 21,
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
    'participant_profile', to_regclass('public.participant_campaign_progress') is not null,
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
        'campaign_tasks','campaign_submissions','ai_draft_requests',
        'account_deletion_requests','participant_campaign_progress'
      )
    ), false)
  );
end;
$$;
revoke all on function public.mvp_readiness() from public;
grant execute on function public.mvp_readiness() to anon, authenticated;

commit;

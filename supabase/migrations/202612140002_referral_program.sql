begin;

-- Migration 22: P2.7c Referral Program & One-Time Workspace AI Unit Rewards
-- Server-enforced attribution, self-referral protection, activation-gated rewards
-- (awarded only after an invited user publishes a real campaign), and idempotent reward ledger.

-- 1. Referral columns on public.profiles
alter table public.profiles
  add column if not exists referral_code text,
  add column if not exists referral_workspace_id uuid references public.workspaces(id) on delete set null,
  add column if not exists referral_clicks integer not null default 0;

alter table public.profiles drop constraint if exists profiles_referral_code_check;
alter table public.profiles add constraint profiles_referral_code_check
  check(referral_code is null or (referral_code = lower(referral_code) and referral_code ~ '^[a-z0-9]{6,16}$'));

alter table public.profiles drop constraint if exists profiles_referral_clicks_check;
alter table public.profiles add constraint profiles_referral_clicks_check
  check(referral_clicks >= 0);

create unique index if not exists profiles_referral_code_unique
  on public.profiles(lower(referral_code)) where referral_code is not null;

-- Backfill referral_code for existing profiles
update public.profiles
set referral_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
where referral_code is null;

-- 2. Referrals attribution table
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_user_id uuid not null unique references auth.users(id) on delete cascade,
  referral_code text not null,
  status text not null default 'registered' check(status in ('registered', 'activated')),
  activated_workspace_id uuid references public.workspaces(id) on delete set null,
  activated_campaign_id uuid references public.campaigns(id) on delete set null,
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  check(referrer_id <> referred_user_id)
);

create index if not exists referrals_referrer_idx
  on public.referrals(referrer_id, status, created_at desc);

alter table public.referrals enable row level security;
revoke all on public.referrals from public, anon, authenticated;
grant select on public.referrals to authenticated;

drop policy if exists own_referrals_read on public.referrals;
create policy own_referrals_read on public.referrals
  for select to authenticated
  using ((referrer_id = auth.uid() or referred_user_id = auth.uid()) and public.has_early_access());

-- 3. Idempotent referral rewards ledger (one-time bonus AI units granted to one owned Workspace)
create table if not exists public.referral_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete set null,
  reward_key text not null,
  label text not null check(char_length(label) between 2 and 120),
  ai_units integer not null check(ai_units > 0 and ai_units <= 50),
  created_at timestamptz not null default now(),
  unique(user_id, reward_key)
);

create index if not exists referral_rewards_user_idx
  on public.referral_rewards(user_id, created_at desc);

alter table public.referral_rewards enable row level security;
revoke all on public.referral_rewards from public, anon, authenticated;
grant select on public.referral_rewards to authenticated;

drop policy if exists own_referral_rewards_read on public.referral_rewards;
create policy own_referral_rewards_read on public.referral_rewards
  for select to authenticated
  using (user_id = auth.uid() and public.has_early_access());

-- 4. Private helper: grant one-time bonus AI units to ONE owned active workspace (idempotent)
create or replace function private.grant_workspace_ai_bonus(
  p_user_id uuid,
  p_preferred_workspace_id uuid,
  p_reward_key text,
  p_label text,
  p_units integer
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_wid uuid;
  v_current_limit integer;
  v_inserted uuid;
begin
  if p_user_id is null or p_units is null or p_units <= 0 then
    return false;
  end if;

  -- Prefer specified workspace if user owns it and it is active
  if p_preferred_workspace_id is not null then
    select w.id into v_wid
    from public.workspaces w
    join public.workspace_memberships m on m.workspace_id = w.id
    where w.id = p_preferred_workspace_id
      and w.status = 'active'
      and m.user_id = p_user_id
      and m.role = 'owner';
  end if;

  -- Otherwise fall back to profile's designated referral_workspace_id
  if v_wid is null then
    select w.id into v_wid
    from public.profiles pr
    join public.workspaces w on w.id = pr.referral_workspace_id
    join public.workspace_memberships m on m.workspace_id = w.id
    where pr.id = p_user_id
      and w.status = 'active'
      and m.user_id = p_user_id
      and m.role = 'owner';
  end if;

  -- Otherwise fall back to earliest active workspace owned by the user
  if v_wid is null then
    select w.id into v_wid
    from public.workspaces w
    join public.workspace_memberships m on m.workspace_id = w.id
    where w.status = 'active'
      and m.user_id = p_user_id
      and m.role = 'owner'
    order by w.created_at asc
    limit 1;
  end if;

  if v_wid is null then
    return false;
  end if;

  insert into public.referral_rewards(user_id, workspace_id, reward_key, label, ai_units)
  values(p_user_id, v_wid, p_reward_key, p_label, p_units)
  on conflict(user_id, reward_key) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return false;
  end if;

  select coalesce(w.ai_request_limit_override, p.ai_request_limit)
  into v_current_limit
  from public.workspaces w
  join public.plans p on p.key = w.plan_key
  where w.id = v_wid
  for update of w;

  update public.workspaces
  set ai_request_limit_override = coalesce(v_current_limit, 0) + p_units
  where id = v_wid;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(v_wid, p_user_id, 'referral.reward_granted', v_inserted);

  return true;
end; $$;

-- 5. Private helper: activate pending referral when an invited user publishes their first campaign
create or replace function private.activate_referral_if_eligible(
  p_actor_id uuid,
  p_workspace_id uuid,
  p_campaign_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_ref public.referrals;
  v_activated_total integer;
begin
  if p_actor_id is null then
    return;
  end if;

  select * into v_ref
  from public.referrals
  where referred_user_id = p_actor_id and status = 'registered'
  for update;
  if not found then
    return;
  end if;

  -- Require that the actor owns the workspace where the campaign is being published
  if not exists(
    select 1 from public.workspace_memberships
    where workspace_id = p_workspace_id and user_id = p_actor_id and role = 'owner'
  ) then
    return;
  end if;

  update public.referrals
  set status = 'activated',
      activated_workspace_id = p_workspace_id,
      activated_campaign_id = p_campaign_id,
      activated_at = now()
  where id = v_ref.id;

  -- Grant +5 AI units to the referrer's designated owned workspace
  perform private.grant_workspace_ai_bonus(
    v_ref.referrer_id,
    null,
    'referral:' || v_ref.id::text,
    'Qualified referral activation',
    5
  );

  -- Grant +3 welcome AI units to the invited user's activated workspace
  perform private.grant_workspace_ai_bonus(
    p_actor_id,
    p_workspace_id,
    'welcome:' || v_ref.id::text,
    'Referral welcome bonus',
    3
  );

  -- Check milestone bonuses for the referrer (3 -> +10 AI units, 5 -> +20 AI units)
  select count(*)::integer into v_activated_total
  from public.referrals
  where referrer_id = v_ref.referrer_id and status = 'activated';

  if v_activated_total >= 3 then
    perform private.grant_workspace_ai_bonus(
      v_ref.referrer_id,
      null,
      'milestone:3',
      '3 activated referrals milestone',
      10
    );
  end if;

  if v_activated_total >= 5 then
    perform private.grant_workspace_ai_bonus(
      v_ref.referrer_id,
      null,
      'milestone:5',
      '5 activated referrals milestone',
      20
    );
  end if;
end; $$;

-- 6. Wire activation hook cleanly into set_campaign_status (preserving every existing guard)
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

  if p_status = 'published' and exists(
    select 1 from public.campaign_tasks
    where campaign_id = p_campaign_id and (char_length(trim(title)) < 2 or char_length(trim(instruction)) < 2)
  ) then
    raise exception 'Complete all task titles and instructions before publishing';
  end if;

  if p_status = 'published' and exists(
    select 1 from public.campaigns where id = p_campaign_id and ends_at is not null and ends_at <= now()
  ) then
    raise exception 'Campaign window already ended. Update the schedule before publishing';
  end if;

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

  if p_status = 'published' then
    perform private.activate_referral_if_eligible(auth.uid(), p_workspace_id, p_campaign_id);
  end if;
end; $$;

-- 7. Public/authenticated RPCs for clicks, attribution, workspace target, summary, and admin stats
create or replace function public.record_referral_click(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_clean text := lower(btrim(coalesce(p_code, '')));
begin
  if v_clean !~ '^[a-z0-9][a-z0-9_-]{2,29}$' then
    return false;
  end if;
  update public.profiles
  set referral_clicks = referral_clicks + 1
  where lower(referral_code) = v_clean or lower(username) = v_clean;
  return found;
end; $$;

create or replace function public.claim_referral_attribution(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_clean text := lower(btrim(coalesce(p_code, '')));
  v_referrer_id uuid;
  v_canonical_code text;
begin
  if auth.uid() is null or not public.has_early_access() then
    raise exception 'Early Access required' using errcode = '42501';
  end if;
  if v_clean !~ '^[a-z0-9][a-z0-9_-]{2,29}$' then
    raise exception 'Enter a valid referral code';
  end if;
  if exists(select 1 from public.referrals where referred_user_id = auth.uid()) then
    raise exception 'A referral code has already been applied to this account';
  end if;
  -- Block retroactive attribution if the user already published a campaign
  if exists(
    select 1 from public.campaigns c
    join public.workspace_memberships m on m.workspace_id = c.workspace_id
    where m.user_id = auth.uid() and m.role = 'owner' and c.published_at is not null
  ) then
    raise exception 'Referral codes must be applied before publishing your first campaign';
  end if;

  select id, coalesce(referral_code, username)
  into v_referrer_id, v_canonical_code
  from public.profiles
  where lower(referral_code) = v_clean or lower(username) = v_clean
  limit 1;

  if v_referrer_id is null then
    raise exception 'Referral code not found';
  end if;
  if v_referrer_id = auth.uid() then
    raise exception 'You cannot use your own referral code';
  end if;

  insert into public.referrals(referrer_id, referred_user_id, referral_code, status)
  values(v_referrer_id, auth.uid(), coalesce(v_canonical_code, v_clean), 'registered')
  on conflict(referred_user_id) do nothing;

  return jsonb_build_object('attributed', true, 'code', coalesce(v_canonical_code, v_clean));
end; $$;

create or replace function public.set_my_referral_workspace(p_workspace_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_early_access() then
    raise exception 'Early Access required' using errcode = '42501';
  end if;
  if not exists(
    select 1 from public.workspaces w
    join public.workspace_memberships m on m.workspace_id = w.id
    where w.id = p_workspace_id and w.status = 'active' and m.user_id = auth.uid() and m.role = 'owner'
  ) then
    raise exception 'Choose an active workspace you own' using errcode = '42501';
  end if;
  update public.profiles
  set referral_workspace_id = p_workspace_id,
      updated_at = now()
  where id = auth.uid();
end; $$;

create or replace function public.get_my_referral_summary() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
  v_username text;
  v_ws uuid;
  v_clicks integer := 0;
  v_registered integer := 0;
  v_activated integer := 0;
  v_earned integer := 0;
  v_invited_code text;
  v_invited_status text;
  v_rewards jsonb;
  v_fallback_name text;
begin
  if auth.uid() is null or not public.has_early_access() then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  select referral_code, username, referral_workspace_id, coalesce(referral_clicks, 0)
  into v_code, v_username, v_ws, v_clicks
  from public.profiles
  where id = auth.uid();

  if not found then
    select coalesce(nullif(btrim(split_part(email, '@', 1)), ''), 'Member')
    into v_fallback_name
    from auth.users where id = auth.uid();
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    insert into public.profiles(id, display_name, referral_code)
    values(auth.uid(), left(coalesce(v_fallback_name, 'Member'), 80), v_code)
    on conflict(id) do update set referral_code = coalesce(public.profiles.referral_code, excluded.referral_code)
    returning referral_code into v_code;
  elsif v_code is null then
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    update public.profiles set referral_code = v_code where id = auth.uid();
  end if;

  select
    count(*)::integer,
    count(*) filter (where status = 'activated')::integer
  into v_registered, v_activated
  from public.referrals
  where referrer_id = auth.uid();

  select referral_code, status
  into v_invited_code, v_invited_status
  from public.referrals
  where referred_user_id = auth.uid();

  select
    coalesce(sum(ai_units), 0)::integer,
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'label', r.label,
        'ai_units', r.ai_units,
        'workspace_id', r.workspace_id,
        'created_at', r.created_at
      )
      order by r.created_at desc
    ), '[]'::jsonb)
  into v_earned, v_rewards
  from public.referral_rewards r
  where r.user_id = auth.uid();

  return jsonb_build_object(
    'referral_code', v_code,
    'username', v_username,
    'referral_workspace_id', v_ws,
    'clicks', v_clicks,
    'registered_count', v_registered,
    'activated_count', v_activated,
    'ai_units_earned', v_earned,
    'invited_by_code', v_invited_code,
    'invited_status', v_invited_status,
    'rewards', v_rewards
  );
end; $$;

create or replace function public.admin_referral_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_early_access() or not public.is_platform_admin() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total_clicks', coalesce((select sum(referral_clicks)::integer from public.profiles), 0),
    'total_registered', coalesce((select count(*)::integer from public.referrals), 0),
    'total_activated', coalesce((select count(*)::integer from public.referrals where status = 'activated'), 0),
    'total_bonus_units', coalesce((select sum(ai_units)::integer from public.referral_rewards), 0)
  );
end; $$;

revoke all on function public.record_referral_click(text) from public;
grant execute on function public.record_referral_click(text) to anon, authenticated;

revoke all on function public.claim_referral_attribution(text) from public, anon;
grant execute on function public.claim_referral_attribution(text) to authenticated;

revoke all on function public.set_my_referral_workspace(uuid) from public, anon;
grant execute on function public.set_my_referral_workspace(uuid) to authenticated;

revoke all on function public.get_my_referral_summary() from public, anon;
grant execute on function public.get_my_referral_summary() to authenticated;

revoke all on function public.admin_referral_overview() from public, anon;
grant execute on function public.admin_referral_overview() to authenticated;

-- 8. Update mvp_readiness() to schema_version 22
create or replace function public.mvp_readiness() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return jsonb_build_object(
    'schema_version', 22,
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
    'referral_program', to_regclass('public.referrals') is not null and to_regclass('public.referral_rewards') is not null,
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
        'account_deletion_requests','participant_campaign_progress',
        'referrals','referral_rewards'
      )
    ), false)
  );
end;
$$;
revoke all on function public.mvp_readiness() from public;
grant execute on function public.mvp_readiness() to anon, authenticated;

commit;

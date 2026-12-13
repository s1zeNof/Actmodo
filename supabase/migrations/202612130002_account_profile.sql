begin;

-- P2.7a Account Profile & Identity Foundation
-- Extends existing public.profiles (one Supabase Auth account for both Workspace User and future Participant modes).
alter table public.profiles
  add column if not exists username text,
  add column if not exists bio text not null default '',
  add column if not exists language text not null default 'en',
  add column if not exists timezone text not null default 'UTC',
  add column if not exists avatar_path text,
  add column if not exists profile_visibility text not null default 'private',
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check(username is null or (username = lower(username) and username ~ '^[a-z0-9][a-z0-9_-]{2,29}$'));

alter table public.profiles drop constraint if exists profiles_bio_check;
alter table public.profiles add constraint profiles_bio_check
  check(char_length(bio) <= 280);

alter table public.profiles drop constraint if exists profiles_language_check;
alter table public.profiles add constraint profiles_language_check
  check(language in ('en', 'uk'));

alter table public.profiles drop constraint if exists profiles_timezone_check;
alter table public.profiles add constraint profiles_timezone_check
  check(char_length(timezone) between 1 and 64);

alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check(avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$');

alter table public.profiles drop constraint if exists profiles_visibility_check;
alter table public.profiles add constraint profiles_visibility_check
  check(profile_visibility in ('private', 'public'));

create unique index if not exists profiles_username_unique
  on public.profiles(lower(username)) where username is not null;

-- Dedicated user-avatars bucket (max 512 KB WebP; app compresses avatars to ~10-40 KB)
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values('user-avatars', 'user-avatars', true, 524288, array['image/webp'])
on conflict(id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/webp'];

create or replace function public.can_manage_user_avatar(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_early_access()
    and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
    and split_part(p_name, '/', 1) = auth.uid()::text;
$$;
revoke all on function public.can_manage_user_avatar(text) from public, anon;
grant execute on function public.can_manage_user_avatar(text) to authenticated;

drop policy if exists user_avatar_insert on storage.objects;
create policy user_avatar_insert on storage.objects for insert to authenticated
  with check(bucket_id = 'user-avatars' and public.can_manage_user_avatar(name));

drop policy if exists user_avatar_select on storage.objects;
create policy user_avatar_select on storage.objects for select to authenticated
  using(bucket_id = 'user-avatars' and public.can_manage_user_avatar(name));

drop policy if exists user_avatar_delete on storage.objects;
create policy user_avatar_delete on storage.objects for delete to authenticated
  using(bucket_id = 'user-avatars' and public.can_manage_user_avatar(name));

-- Narrow profile update RPC: only the authenticated user's own allowed fields can be updated.
-- Privileged fields (platform_admin, early_access, roles, AI units) are never touched here.
create or replace function public.update_my_profile(
  p_display_name text,
  p_username text default null,
  p_bio text default '',
  p_language text default 'en',
  p_timezone text default 'UTC'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_display_name, ''));
  v_username text := nullif(lower(btrim(coalesce(p_username, ''))), '');
  v_bio text := btrim(coalesce(p_bio, ''));
  v_lang text := lower(btrim(coalesce(p_language, 'en')));
  v_tz text := btrim(coalesce(p_timezone, 'UTC'));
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
  if v_lang not in ('en', 'uk') then
    raise exception 'Unsupported language';
  end if;
  if char_length(v_tz) < 1 or char_length(v_tz) > 64 then
    raise exception 'Invalid timezone';
  end if;

  insert into public.profiles(id, display_name, username, bio, language, timezone, updated_at)
  values(auth.uid(), v_name, v_username, v_bio, v_lang, v_tz, now())
  on conflict(id) do update set
    display_name = excluded.display_name,
    username = excluded.username,
    bio = excluded.bio,
    language = excluded.language,
    timezone = excluded.timezone,
    updated_at = now();
end;
$$;
revoke all on function public.update_my_profile(text, text, text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text, text, text) to authenticated;

-- Narrow avatar update RPC: validates ownership and existence in storage.objects.
create or replace function public.set_my_avatar(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_fallback_name text;
begin
  if not public.has_early_access() then
    raise exception 'Early Access required' using errcode = '42501';
  end if;
  if p_path is not null then
    if not public.can_manage_user_avatar(p_path)
       or not exists(select 1 from storage.objects where bucket_id = 'user-avatars' and name = p_path)
    then
      raise exception 'Invalid profile avatar';
    end if;
  end if;

  select coalesce(
    nullif(btrim(split_part(email, '@', 1)), ''),
    'Member'
  ) into v_fallback_name from auth.users where id = auth.uid();

  insert into public.profiles(id, display_name, avatar_path, updated_at)
  values(auth.uid(), left(coalesce(v_fallback_name, 'Member'), 80), p_path, now())
  on conflict(id) do update set
    avatar_path = excluded.avatar_path,
    updated_at = now();
end;
$$;
revoke all on function public.set_my_avatar(text) from public, anon;
grant execute on function public.set_my_avatar(text) to authenticated;

-- Update mvp_readiness() to report schema_version 17 and user_avatars_bucket
create or replace function public.mvp_readiness() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return jsonb_build_object(
    'schema_version', 17,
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
    'platform_admins_table', to_regclass('private.platform_admins') is not null,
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
        'campaign_tasks','campaign_submissions','ai_draft_requests'
      )
    ), false)
  );
end;
$$;
revoke all on function public.mvp_readiness() from public;
grant execute on function public.mvp_readiness() to anon, authenticated;

commit;

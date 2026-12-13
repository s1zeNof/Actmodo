begin;

-- Migration 18: Expand allowed profile languages (global Web3 top languages + Ukrainian; no Russian)
alter table public.profiles drop constraint if exists profiles_language_check;
alter table public.profiles add constraint profiles_language_check
  check(language in ('en', 'uk', 'es', 'de', 'fr', 'pt', 'pl', 'tr', 'ja', 'ko', 'zh'));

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
  if v_lang not in ('en', 'uk', 'es', 'de', 'fr', 'pt', 'pl', 'tr', 'ja', 'ko', 'zh') then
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

commit;

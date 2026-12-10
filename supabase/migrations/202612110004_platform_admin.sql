begin;
create table private.platform_admins (
  user_id uuid primary key references auth.users on delete cascade,
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table private.platform_admins enable row level security;
revoke all on private.platform_admins from public,anon,authenticated;
create table private.admin_events (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users,
  action text not null,
  target_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table private.admin_events enable row level security;
revoke all on private.admin_events from public,anon,authenticated;

create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_early_access() and exists(select 1 from private.platform_admins where user_id=auth.uid() and enabled);
$$;
revoke all on function public.is_platform_admin() from public,anon;
grant execute on function public.is_platform_admin() to authenticated;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  return jsonb_build_object(
    'users',(select count(*) from auth.users),
    'approved_users',(select count(*) from auth.users u join private.early_access a on a.email=lower(u.email) where a.enabled and u.email_confirmed_at is not null),
    'workspaces',(select count(*) from public.workspaces),
    'projects',(select count(*) from public.projects),
    'published_campaigns',(select count(*) from public.campaigns where status='published'),
    'responses',(select count(*) from public.campaign_submissions),
    'ai_units',(select coalesce(sum(units),0) from public.usage_events),
    'failed_ai_requests',(select count(*) from public.ai_draft_requests where status='failed'),
    'plans',(select coalesce(jsonb_agg(jsonb_build_object('key',key,'project_limit',project_limit,'member_limit',member_limit,'ai_request_limit',ai_request_limit) order by key),'[]'::jsonb) from public.plans)
  );
end; $$;

create function public.admin_directory(p_section text,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare items jsonb; total bigint; page integer:=greatest(1,least(coalesce(p_page,1),10000));
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_section='users' then
    select count(*) into total from auth.users;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select u.id,u.email,u.email_confirmed_at is not null as confirmed,
        coalesce(a.enabled,false) as approved,exists(select 1 from private.platform_admins pa where pa.user_id=u.id and pa.enabled) as platform_admin
      from auth.users u left join private.early_access a on a.email=lower(u.email)
      order by u.id limit 20 offset (page-1)*20
    ) row;
  elsif p_section='workspaces' then
    select count(*) into total from public.workspaces;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select w.id,w.name,w.slug,w.plan_key,
        (select count(*) from public.workspace_memberships m where m.workspace_id=w.id) as members,
        (select count(*) from public.projects p where p.workspace_id=w.id) as projects,
        coalesce((select enabled from public.workspace_features f where f.workspace_id=w.id and feature_key='ai_campaigns'),false) as ai_enabled
      from public.workspaces w order by w.created_at desc,w.id limit 20 offset (page-1)*20
    ) row;
  elsif p_section='campaigns' then
    select count(*) into total from public.campaigns;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select c.id,c.title,c.status,c.published_revision,w.name as workspace_name,
        (select count(*) from public.campaign_submissions s where s.campaign_id=c.id) as responses
      from public.campaigns c join public.workspaces w on w.id=c.workspace_id
      order by c.updated_at desc,c.id limit 20 offset (page-1)*20
    ) row;
  elsif p_section='audit' then
    select count(*) into total from private.admin_events;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select id,actor_id,action,target_id,details,created_at from private.admin_events order by id desc limit 20 offset (page-1)*20
    ) row;
  else raise exception 'Unknown admin section'; end if;
  return jsonb_build_object('rows',items,'total',total,'page',page,'page_size',20);
end; $$;

create function public.admin_set_access(p_user_id uuid,p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare target_email text; confirmed boolean;
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_enabled is null then raise exception 'Choose an access state'; end if;
  if exists(select 1 from private.platform_admins where user_id=p_user_id and enabled) then
    raise exception 'Platform administrator access is managed only by the project operator';
  end if;
  select lower(email),email_confirmed_at is not null into target_email,confirmed from auth.users where id=p_user_id;
  if not found or target_email is null or (p_enabled and not confirmed) then raise exception 'A confirmed existing account is required'; end if;
  insert into private.early_access(email,enabled) values(target_email,p_enabled) on conflict(email) do update set enabled=excluded.enabled;
  insert into private.admin_events(actor_id,action,target_id,details) values(auth.uid(),'access.updated',p_user_id,jsonb_build_object('enabled',p_enabled));
end; $$;

create function public.admin_set_workspace(p_workspace_id uuid,p_plan_key text,p_ai_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_ai_enabled is null or not exists(select 1 from public.plans where key=p_plan_key) then raise exception 'Choose an existing plan'; end if;
  update public.workspaces set plan_key=p_plan_key where id=p_workspace_id;
  if not found then raise exception 'Workspace not found'; end if;
  insert into public.workspace_features(workspace_id,feature_key,enabled) values(p_workspace_id,'ai_campaigns',p_ai_enabled)
    on conflict(workspace_id,feature_key) do update set enabled=excluded.enabled;
  insert into private.admin_events(actor_id,action,target_id,details) values(auth.uid(),'workspace.updated',p_workspace_id,jsonb_build_object('plan',p_plan_key,'ai_feature',p_ai_enabled));
end; $$;

create function public.admin_set_campaign(p_campaign_id uuid,p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_status not in ('archived','draft') or p_status is null then raise exception 'Admin moderation can only archive or return to draft'; end if;
  update public.campaigns set status=p_status,updated_at=now() where id=p_campaign_id;
  if not found then raise exception 'Campaign not found'; end if;
  insert into private.admin_events(actor_id,action,target_id,details) values(auth.uid(),'campaign.moderated',p_campaign_id,jsonb_build_object('status',p_status));
end; $$;
revoke all on function public.admin_overview(),public.admin_directory(text,integer),public.admin_set_access(uuid,boolean),public.admin_set_workspace(uuid,text,boolean),public.admin_set_campaign(uuid,text) from public,anon;
grant execute on function public.admin_overview(),public.admin_directory(text,integer),public.admin_set_access(uuid,boolean),public.admin_set_workspace(uuid,text,boolean),public.admin_set_campaign(uuid,text) to authenticated;
-- Bootstrap is operator-only. No account receives administrator rights automatically.
create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('schema_version',8,'platform_admin_pipeline',exists(select 1 from information_schema.tables where table_schema='private' and table_name='platform_admins'),'ai_draft_pipeline',exists(select 1 from information_schema.tables where table_schema='public' and table_name='ai_draft_requests'),'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null
      and to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text)') is null,
    'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;
commit;

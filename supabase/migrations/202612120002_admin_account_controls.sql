begin;

create table private.account_controls (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null check(status in ('active','suspended')),
  reason text check(reason is null or char_length(reason)<=240),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table private.account_controls enable row level security;
revoke all on private.account_controls from public,anon,authenticated;

create or replace function public.has_early_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from auth.users u
    join private.early_access a on a.email=lower(u.email) and a.enabled
    left join private.account_controls c on c.user_id=u.id
    where u.id=auth.uid() and u.email_confirmed_at is not null
      and coalesce(c.status,'active')='active'
  );
$$;
revoke all on function public.has_early_access() from public,anon;
grant execute on function public.has_early_access() to authenticated;

create function public.admin_account_details(p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare items jsonb; page integer:=greatest(1,least(coalesce(p_page,1),10000));
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
    select u.id,u.id=auth.uid() as is_self,coalesce(c.status,'active') as account_status,c.reason as account_status_reason,c.updated_at as account_status_updated_at,
      (select coalesce(jsonb_agg(event_row order by event_row->>'created_at' desc),'[]'::jsonb) from (
        select jsonb_build_object('event_type',e.event_type,'workspace_name',w.name,'created_at',e.created_at) as event_row
        from public.audit_events e join public.workspaces w on w.id=e.workspace_id
        where e.actor_id=u.id order by e.created_at desc limit 8
      ) activity) as recent_activity,
      (select coalesce(jsonb_agg(event_row order by event_row->>'created_at' desc),'[]'::jsonb) from (
        select jsonb_build_object('event_type',e.action,'workspace_name',null,'created_at',e.created_at) as event_row
        from private.admin_events e where e.target_id=u.id or e.actor_id=u.id
        order by e.created_at desc limit 8
      ) activity) as admin_activity
    from auth.users u left join private.account_controls c on c.user_id=u.id
    order by u.created_at desc,u.id limit 20 offset (page-1)*20
  ) row;
  return jsonb_build_object('rows',items,'page',page,'page_size',20);
end; $$;

create function public.admin_set_account_status(p_user_id uuid,p_status text,p_reason text default null) returns void
language plpgsql security definer set search_path='' as $$
declare reason_value text:=nullif(trim(coalesce(p_reason,'')),'');
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_status is null or p_status not in ('active','suspended') then raise exception 'Choose a valid account status'; end if;
  if p_user_id=auth.uid() then raise exception 'You cannot change your own account status'; end if;
  if exists(select 1 from private.platform_admins where user_id=p_user_id and enabled) then
    raise exception 'Platform administrator account status is managed by the project operator';
  end if;
  if not exists(select 1 from auth.users where id=p_user_id) then raise exception 'Account not found'; end if;
  if char_length(coalesce(reason_value,''))>240 or (p_status='suspended' and char_length(coalesce(reason_value,''))<5) then
    raise exception 'Add a brief reason of 5 to 240 characters when suspending an account';
  end if;
  insert into private.account_controls(user_id,status,reason,updated_by,updated_at)
    values(p_user_id,p_status,case when p_status='suspended' then reason_value else null end,auth.uid(),now())
    on conflict(user_id) do update set status=excluded.status,reason=excluded.reason,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
  insert into private.admin_events(actor_id,action,target_id,details)
    values(auth.uid(),'account.status_updated',p_user_id,jsonb_build_object('status',p_status));
end; $$;

revoke all on function public.admin_account_details(integer),public.admin_set_account_status(uuid,text,text) from public,anon;
grant execute on function public.admin_account_details(integer),public.admin_set_account_status(uuid,text,text) to authenticated;

create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('schema_version',12,'account_controls',to_regprocedure('public.admin_set_account_status(uuid,text,text)') is not null,'admin_control_plane',to_regprocedure('public.admin_update_workspace(uuid,text,boolean,integer,integer,integer,integer,text)') is not null,'campaign_operations',to_regprocedure('public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer)') is not null,'audience_insights',to_regprocedure('public.workspace_campaign_insights(uuid)') is not null,'platform_admin_pipeline',exists(select 1 from private.platform_admins where enabled),'ai_draft_pipeline',exists(select 1 from public.ai_draft_requests),'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null,'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;

commit;

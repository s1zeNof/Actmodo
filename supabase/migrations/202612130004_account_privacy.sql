begin;

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  status text not null default 'pending' check(status in ('pending','reviewed','cancelled')),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create unique index account_deletion_active on public.account_deletion_requests(user_id)
  where status in ('pending','reviewed');
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;
grant select on public.account_deletion_requests to authenticated;
create policy own_request_read on public.account_deletion_requests for select to authenticated
  using (user_id=auth.uid() and public.has_early_access());

create function public.account_closure_blockers() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'name',w.name,'slug',w.slug) order by w.name,w.id)
    from public.workspaces w join public.workspace_memberships m on m.workspace_id=w.id
    where w.status='active' and m.user_id=auth.uid() and m.role='owner'
      and not exists(select 1 from public.workspace_memberships other
        where other.workspace_id=w.id and other.role='owner' and other.user_id<>auth.uid())), '[]'::jsonb);
end;
$$;

create function public.request_account_closure(p_confirmation text, p_confirmed boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_confirmation is distinct from 'DELETE' or p_confirmed is distinct from true then
    raise exception 'Explicit confirmation required' using errcode='22023';
  end if;
  -- Serialize repeated requests and lock owned workspace rows during the eligibility check.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 19));
  perform w.id from public.workspaces w join public.workspace_memberships m on m.workspace_id=w.id
    where m.user_id=auth.uid() and m.role='owner' order by w.id for update of w;
  if jsonb_array_length(public.account_closure_blockers())>0 then
    raise exception 'Transfer sole workspace ownership first' using errcode='23514';
  end if;
  select id into result from public.account_deletion_requests
    where user_id=auth.uid() and status in ('pending','reviewed');
  if result is null then
    insert into public.account_deletion_requests(user_id) values(auth.uid()) returning id into result;
  end if;
  return result;
end;
$$;

create function public.cancel_account_closure(p_request_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode='42501'; end if;
  update public.account_deletion_requests set status='cancelled',cancelled_at=now()
    where id=p_request_id and user_id=auth.uid() and status in ('pending','reviewed');
  if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
end;
$$;

create function public.export_my_personal_data() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode='42501'; end if;
  return jsonb_build_object(
    'profile',(select jsonb_build_object('id',p.id,'display_name',p.display_name,
      'username',p.username,'bio',p.bio,'language',p.language,'timezone',p.timezone,
      'avatar_path',p.avatar_path,'profile_visibility',p.profile_visibility,
      'created_at',p.created_at,'updated_at',p.updated_at) from public.profiles p where p.id=auth.uid()),
    'memberships',coalesce((select jsonb_agg(jsonb_build_object('workspace_id',w.id,
      'workspace_name',w.name,'workspace_slug',w.slug,'role',m.role,'joined_at',m.created_at) order by m.created_at,w.id)
      from public.workspace_memberships m join public.workspaces w on w.id=m.workspace_id
      where m.user_id=auth.uid()),'[]'::jsonb),
    'recent_audit_events',coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc,e.id desc)
      from (select id,workspace_id,actor_id,event_type,created_at from public.audit_events
        where actor_id=auth.uid() order by created_at desc,id desc limit 200) e),'[]'::jsonb),
    'audit_export_limit',200,
    'closure_requests',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc)
      from (select id,status,created_at,cancelled_at,reviewed_at from public.account_deletion_requests
        where user_id=auth.uid() order by created_at desc limit 50) r),'[]'::jsonb)
  );
end;
$$;

create function public.admin_account_closures(p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.has_early_access() or not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  return jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(r)) from (
    select r.id,r.user_id,r.status,r.created_at,r.reviewed_at,u.email
    from public.account_deletion_requests r join auth.users u on u.id=r.user_id
    where r.status in ('pending','reviewed') order by r.created_at,r.id
    limit 25 offset (greatest(1,least(coalesce(p_page,1),10000))-1)*25
  ) r),'[]'::jsonb));
end;
$$;
create function public.admin_review_account_closure(p_request_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.has_early_access() or not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  update public.account_deletion_requests set status='reviewed',reviewed_at=now(),reviewed_by=auth.uid()
    where id=p_request_id and status='pending';
  if not found then raise exception 'Request unavailable' using errcode='22023'; end if;
  insert into private.admin_events(actor_id,action,target_id,details)
    values(auth.uid(),'account.closure_reviewed',p_request_id,'{}'::jsonb);
end;
$$;
revoke all on function public.account_closure_blockers(), public.request_account_closure(text,boolean),
 public.cancel_account_closure(uuid), public.export_my_personal_data(), public.admin_account_closures(integer),
 public.admin_review_account_closure(uuid) from public,anon;
grant execute on function public.account_closure_blockers(), public.request_account_closure(text,boolean),
 public.cancel_account_closure(uuid), public.export_my_personal_data(), public.admin_account_closures(integer),
 public.admin_review_account_closure(uuid) to authenticated;
commit;

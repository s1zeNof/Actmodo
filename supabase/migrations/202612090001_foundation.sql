-- Application Foundation. No seed users, service keys or production data.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table private.early_access (
  email text primary key check (email = lower(email)),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table private.early_access enable row level security;
revoke all on private.early_access from public,anon,authenticated;
create table public.plans (
  key text primary key,
  project_limit integer not null check(project_limit > 0),
  member_limit integer not null check(member_limit > 0),
  ai_request_limit integer not null default 0 check(ai_request_limit >= 0)
);
insert into public.plans values ('early_access', 3, 5, 0);

create function public.has_early_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users u join private.early_access a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null and a.enabled);
$$;
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check(char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(name) between 2 and 80),
  slug text not null unique check(slug ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
  created_by uuid not null references auth.users,
  plan_key text not null default 'early_access' references public.plans,
  created_at timestamptz not null default now()
);
create table public.workspace_memberships (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check(role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(),
  primary key(workspace_id,user_id)
);
create index on public.workspace_memberships(user_id);
create function private.has_role(wid uuid, roles text[] default array['owner','admin','member','viewer']) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_early_access() and exists(select 1 from public.workspace_memberships
    where workspace_id = wid and user_id = auth.uid() and role = any(roles));
$$;
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check(char_length(name) between 2 and 80),
  slug text not null check(slug ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
  description text not null default '' check(char_length(description) <= 2000),
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),
  unique(workspace_id,slug), unique(id,workspace_id)
);
create index on public.projects(workspace_id);
create table public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  project_id uuid not null,
  title text not null check(char_length(title) between 2 and 120),
  kind text not null check(kind in ('note','url')),
  content text not null check(char_length(content) between 1 and 30000),
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),
  foreign key(project_id,workspace_id) references public.projects(id,workspace_id) on delete cascade
);
create index on public.knowledge_sources(workspace_id);
create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  email text not null check(email = lower(email) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  role text not null check(role in ('admin','member','viewer')),
  invited_by uuid not null references auth.users,
  status text not null default 'pending' check(status in ('pending','accepted','revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create unique index invitations_pending_unique on public.workspace_invitations(workspace_id,email) where status = 'pending';
create table public.workspace_features (
  workspace_id uuid not null references public.workspaces on delete cascade,
  feature_key text not null,
  enabled boolean not null default false,
  primary key(workspace_id,feature_key)
);
create table public.usage_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  actor_id uuid references auth.users,
  feature_key text not null,
  units integer not null check(units > 0),
  created_at timestamptz not null default now()
);
create index on public.usage_events(workspace_id,created_at);
create table public.audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  actor_id uuid references auth.users,
  event_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index on public.audit_events(workspace_id,created_at);

-- All writes use narrow checked RPCs; no arbitrary role/plan/usage mutation.
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.projects enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.workspace_features enable row level security;
alter table public.usage_events enable row level security;
alter table public.audit_events enable row level security;

create policy plans_read on public.plans for select to authenticated using(public.has_early_access());
create policy profile_self on public.profiles for select to authenticated using(id = auth.uid() and public.has_early_access());
create policy workspace_read on public.workspaces for select to authenticated using(private.has_role(id));
create policy member_read on public.workspace_memberships for select to authenticated using(private.has_role(workspace_id));
create policy project_read on public.projects for select to authenticated using(private.has_role(workspace_id));
create policy knowledge_read on public.knowledge_sources for select to authenticated using(private.has_role(workspace_id));
-- Avoid granting auth.users reads to application roles: use a narrow helper instead.
create function private.current_email() returns text language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users where id = auth.uid();
$$;
create policy invitation_read on public.workspace_invitations for select to authenticated using(
  private.has_role(workspace_id,array['owner','admin']) or (public.has_early_access() and email = private.current_email())
);
create policy features_read on public.workspace_features for select to authenticated using(private.has_role(workspace_id));
create policy usage_read on public.usage_events for select to authenticated using(private.has_role(workspace_id,array['owner','admin']));
create policy audit_read on public.audit_events for select to authenticated using(private.has_role(workspace_id));

create function public.create_workspace(p_name text, p_slug text, p_project_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare wid uuid; pid uuid;
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if (select count(*) from public.workspaces where created_by = auth.uid()) >= 3 then raise exception 'Workspace limit reached'; end if;
  insert into public.profiles(id,display_name) values(auth.uid(),trim(p_display_name))
    on conflict(id) do update set display_name = excluded.display_name;
  insert into public.workspaces(name,slug,created_by) values(trim(p_name),p_slug,auth.uid()) returning id into wid;
  insert into public.workspace_memberships values(wid,auth.uid(),'owner',now());
  insert into public.projects(workspace_id,name,slug,created_by) values(wid,trim(p_project_name),'first-project',auth.uid()) returning id into pid;
  insert into public.workspace_features(workspace_id,feature_key) values(wid,'ai_campaigns'),(wid,'campaigns'),(wid,'analytics'),(wid,'integrations');
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(wid,auth.uid(),'workspace.created',wid),(wid,auth.uid(),'project.created',pid);
  return wid;
end; $$;
create function public.create_project(p_workspace_id uuid,p_name text,p_slug text,p_description text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare pid uuid; project_cap integer;
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  select p.project_limit into project_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=p_workspace_id for update of w;
  if (select count(*) from public.projects where workspace_id=p_workspace_id) >= project_cap then raise exception 'Project limit reached'; end if;
  insert into public.projects(workspace_id,name,slug,description,created_by) values(p_workspace_id,trim(p_name),p_slug,p_description,auth.uid()) returning id into pid;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'project.created',pid);
  return pid;
end; $$;
create function public.add_knowledge(p_workspace_id uuid,p_project_id uuid,p_title text,p_kind text,p_content text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  perform 1 from public.workspaces where id=p_workspace_id for update;
  if (select count(*) from public.knowledge_sources where workspace_id=p_workspace_id) >= 50 then raise exception 'Knowledge source limit reached'; end if;
  if p_kind='url' and p_content !~ '^https?://[^[:space:]]+$' then raise exception 'Invalid URL'; end if;
  insert into public.knowledge_sources(workspace_id,project_id,title,kind,content,created_by)
    values(p_workspace_id,p_project_id,trim(p_title),p_kind,p_content,auth.uid()) returning id into sid;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'knowledge.added',sid);
  return sid;
end; $$;
create function public.rename_workspace(p_workspace_id uuid,p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id,array['owner','admin']) then raise exception 'Access denied' using errcode='42501'; end if;
  update public.workspaces set name=trim(p_name) where id=p_workspace_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'workspace.renamed',p_workspace_id);
end; $$;
create function public.invite_member(p_workspace_id uuid,p_email text,p_role text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare iid uuid; member_cap integer;
begin
  if not private.has_role(p_workspace_id,array['owner','admin']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_role not in ('admin','member','viewer') then raise exception 'Invalid role'; end if;
  select p.member_limit into member_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=p_workspace_id for update of w;
  update public.workspace_invitations set status='revoked' where workspace_id=p_workspace_id and status='pending' and expires_at<=now();
  if (select count(*) from public.workspace_memberships where workspace_id=p_workspace_id) + (select count(*) from public.workspace_invitations where workspace_id=p_workspace_id and status='pending') >= member_cap then raise exception 'Seat limit reached'; end if;
  insert into public.workspace_invitations(workspace_id,email,role,invited_by) values(p_workspace_id,lower(trim(p_email)),p_role,auth.uid()) returning id into iid;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'member.invited',iid);
  return iid;
end; $$;
create function public.accept_invitation(p_invitation_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare invitation public.workspace_invitations; member_cap integer;
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode='42501'; end if;
  select * into invitation from public.workspace_invitations where id=p_invitation_id and status='pending' and expires_at>now() and email=private.current_email() for update;
  if not found then raise exception 'Invitation unavailable' using errcode='42501'; end if;
  select p.member_limit into member_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=invitation.workspace_id for update of w;
  if (select count(*) from public.workspace_memberships where workspace_id=invitation.workspace_id) >= member_cap then raise exception 'Seat limit reached'; end if;
  insert into public.workspace_memberships(workspace_id,user_id,role) values(invitation.workspace_id,auth.uid(),invitation.role) on conflict do nothing;
  update public.workspace_invitations set status='accepted' where id=p_invitation_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(invitation.workspace_id,auth.uid(),'member.joined',auth.uid());
  return invitation.workspace_id;
end; $$;

-- Explicit grants: Supabase defaults must not accidentally grant writes.
revoke all on public.plans,public.profiles,public.workspaces,public.workspace_memberships,public.projects,public.knowledge_sources,public.workspace_invitations,public.workspace_features,public.usage_events,public.audit_events from anon, authenticated;
grant select on public.plans,public.profiles,public.workspaces,public.workspace_memberships,public.projects,public.knowledge_sources,public.workspace_invitations,public.workspace_features,public.usage_events,public.audit_events to authenticated;
revoke all on function public.has_early_access(),public.create_workspace(text,text,text,text),public.create_project(uuid,text,text,text),public.add_knowledge(uuid,uuid,text,text,text),public.rename_workspace(uuid,text),public.invite_member(uuid,text,text),public.accept_invitation(uuid) from public,anon;
grant execute on function public.has_early_access(),public.create_workspace(text,text,text,text),public.create_project(uuid,text,text,text),public.add_knowledge(uuid,uuid,text,text,text),public.rename_workspace(uuid,text),public.invite_member(uuid,text,text),public.accept_invitation(uuid) to authenticated;
revoke all on function private.has_role(uuid,text[]),private.current_email() from public,anon;
grant execute on function private.has_role(uuid,text[]),private.current_email() to authenticated;
commit;

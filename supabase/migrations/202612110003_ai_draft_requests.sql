begin;
create table public.ai_draft_requests(
  id uuid primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  project_id uuid not null,
  created_by uuid not null references auth.users,
  status text not null default 'reserved' check(status in ('reserved','completed','failed')),
  campaign_id uuid references public.campaigns on delete set null,
  created_at timestamptz not null default now(),
  foreign key(project_id,workspace_id) references public.projects(id,workspace_id) on delete cascade
);
alter table public.ai_draft_requests enable row level security;
create policy ai_draft_request_read on public.ai_draft_requests for select to authenticated using(created_by=auth.uid() and private.has_role(workspace_id));
revoke all on public.ai_draft_requests from anon,authenticated;
grant select on public.ai_draft_requests to authenticated;

create function public.begin_campaign_generation(p_workspace_id uuid,p_project_id uuid,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare existing public.ai_draft_requests;
begin
  if p_request_id is null or not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  perform 1 from public.workspaces where id=p_workspace_id for update;
  if not exists(select 1 from public.projects where id=p_project_id and workspace_id=p_workspace_id) then raise exception 'Project not found' using errcode='42501'; end if;
  select * into existing from public.ai_draft_requests where id=p_request_id;
  if found then
    if existing.workspace_id<>p_workspace_id or existing.project_id<>p_project_id or existing.created_by<>auth.uid() then raise exception 'Access denied' using errcode='42501'; end if;
    return jsonb_build_object('started',false,'status',existing.status,'campaign_id',existing.campaign_id);
  end if;
  if not exists(select 1 from public.workspace_features where workspace_id=p_workspace_id and feature_key='ai_campaigns' and enabled) then
    raise exception 'AI generation is not enabled for this workspace';
  end if;
  if (select count(*) from public.campaigns where workspace_id=p_workspace_id)>=25 then raise exception 'Campaign limit reached'; end if;
  if not public.reserve_ai_budget(p_workspace_id,'ai_campaigns',1) then raise exception 'AI request allowance exhausted'; end if;
  insert into public.ai_draft_requests(id,workspace_id,project_id,created_by) values(p_request_id,p_workspace_id,p_project_id,auth.uid());
  return jsonb_build_object('started',true,'status','reserved');
end; $$;

create function public.complete_campaign_generation(p_request_id uuid,p_title text,p_slug text,p_goal text,p_summary text,p_tasks jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare request public.ai_draft_requests; cid uuid;
begin
  select * into request from public.ai_draft_requests where id=p_request_id for update;
  if not found or request.created_by<>auth.uid() or not private.has_role(request.workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if request.status='completed' then return request.campaign_id; end if;
  if request.status<>'reserved' or request.created_at < now()-interval '2 minutes' then raise exception 'AI request is no longer active'; end if;
  cid:=public.create_campaign(request.workspace_id,request.project_id,p_title,p_slug,p_goal,p_summary,'manual',p_tasks);
  update public.campaigns set draft_source='ai' where id=cid and workspace_id=request.workspace_id;
  update public.ai_draft_requests set status='completed',campaign_id=cid where id=p_request_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(request.workspace_id,auth.uid(),'campaign.ai_draft_created',cid);
  return cid;
end; $$;

create function public.fail_campaign_generation(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare request public.ai_draft_requests;
begin
  select * into request from public.ai_draft_requests where id=p_request_id for update;
  if not found or request.created_by<>auth.uid() or not private.has_role(request.workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  update public.ai_draft_requests set status='failed' where id=p_request_id and status='reserved';
end; $$;
revoke all on function public.begin_campaign_generation(uuid,uuid,uuid),public.complete_campaign_generation(uuid,text,text,text,text,jsonb),public.fail_campaign_generation(uuid) from public,anon;
grant execute on function public.begin_campaign_generation(uuid,uuid,uuid),public.complete_campaign_generation(uuid,text,text,text,text,jsonb),public.fail_campaign_generation(uuid) to authenticated;
-- No workspace features or plan allowances are enabled by this migration.
create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('schema_version',7,'ai_draft_pipeline',exists(select 1 from information_schema.tables where table_schema='public' and table_name='ai_draft_requests'),'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null
      and to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text)') is null,
    'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;
commit;

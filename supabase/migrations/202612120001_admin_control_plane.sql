begin;

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='campaigns' and column_name='starts_at'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='campaigns' and column_name='ends_at'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='campaigns' and column_name='responses_paused'
  ) then
    raise exception 'Migration prerequisite missing: apply 202612110006_campaign_operations.sql before 202612120001_admin_control_plane.sql';
  end if;
end $$;

alter table public.plans
  add column campaign_limit integer not null default 25 check(campaign_limit between 1 and 1000);

alter table public.workspaces
  add column project_limit_override integer check(project_limit_override between 1 and 100),
  add column member_limit_override integer check(member_limit_override between 1 and 1000),
  add column ai_request_limit_override integer check(ai_request_limit_override between 0 and 100000),
  add column campaign_limit_override integer check(campaign_limit_override between 1 and 1000),
  add column status text not null default 'active' check(status in ('active','suspended'));

create or replace function private.has_role(wid uuid, roles text[] default array['owner','admin','member','viewer']) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_early_access() and exists(
    select 1 from public.workspace_memberships m
    join public.workspaces w on w.id=m.workspace_id
    where m.workspace_id=wid and m.user_id=auth.uid() and m.role=any(roles) and w.status='active'
  );
$$;

create or replace function public.get_published_campaign(p_workspace_slug text,p_campaign_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
  select c.published_snapshot || jsonb_build_object('workspace_name',w.name,'workspace_slug',w.slug,'workspace_logo_path',w.logo_path,'project_name',p.name,
    'campaign',(c.published_snapshot->'campaign') || jsonb_build_object('published_at',c.published_at,'revision',c.published_revision),
    'intake',jsonb_build_object('starts_at',c.starts_at,'ends_at',c.ends_at,'state',case
      when c.ends_at is not null and c.ends_at<=now() then 'ended'
      when c.responses_paused then 'paused'
      when (select count(*) from public.campaign_submissions s where s.campaign_id=c.id)>=c.response_limit then 'full'
      else 'open' end))
  from public.campaigns c join public.workspaces w on w.id=c.workspace_id join public.projects p on p.id=c.project_id and p.workspace_id=c.workspace_id
  where w.status='active' and w.slug=lower(trim(p_workspace_slug)) and c.published_slug=lower(trim(p_campaign_slug)) and c.status='published' and (c.starts_at is null or c.starts_at<=now());
$$;

create or replace function public.submit_campaign_entry(p_workspace_slug text,p_campaign_slug text,p_participant_name text,p_participant_contact text,p_completed_task_ids uuid[],p_feedback text,p_expected_revision integer,p_request_id uuid,p_task_responses jsonb,p_consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare cid uuid; wid uuid; snapshot jsonb; revision integer; valid_ids uuid[]; sub_id uuid; existing_fingerprint text; fingerprint text;
begin
  if p_request_id is null or p_expected_revision is null or p_expected_revision<1 or p_consent is distinct from true then raise exception 'Submission consent and request information are required'; end if;
  if char_length(coalesce(p_participant_name,''))>80 or char_length(coalesce(p_participant_contact,''))>160 or char_length(trim(coalesce(p_feedback,''))) not between 2 and 2000 or coalesce(cardinality(p_completed_task_ids),0)>12 or p_task_responses is null or jsonb_typeof(p_task_responses)<>'object' then raise exception 'Invalid submission'; end if;
  if (select count(*) from jsonb_each(p_task_responses))>12 or exists(select 1 from jsonb_each(p_task_responses) entry where jsonb_typeof(entry.value)<>'string' or char_length(entry.value #>> '{}')>2000) then raise exception 'Invalid task responses'; end if;
  select c.id,c.workspace_id,c.published_snapshot,c.published_revision into cid,wid,snapshot,revision
  from public.campaigns c join public.workspaces w on w.id=c.workspace_id
  where w.status='active' and w.slug=lower(trim(p_workspace_slug)) and c.published_slug=lower(trim(p_campaign_slug)) and c.status='published'
  for update of c;
  if not found then raise exception 'Campaign is not available' using errcode='42501'; end if;
  select coalesce(array_agg(distinct id order by id),'{}'::uuid[]) into valid_ids from unnest(coalesce(p_completed_task_ids,'{}'::uuid[])) id;
  fingerprint:=md5(jsonb_build_object('name',trim(coalesce(p_participant_name,'')),'contact',trim(coalesce(p_participant_contact,'')),'tasks',valid_ids,'feedback',trim(p_feedback),'revision',p_expected_revision,'responses',p_task_responses)::text);
  select id,request_fingerprint into sub_id,existing_fingerprint from public.campaign_submissions where campaign_id=cid and request_id=p_request_id;
  if found then if existing_fingerprint<>fingerprint then raise exception 'This request was already submitted'; end if; return sub_id; end if;
  if exists(select 1 from public.campaigns where id=cid and (responses_paused or (starts_at is not null and starts_at>clock_timestamp()) or (ends_at is not null and ends_at<=clock_timestamp()))) then raise exception 'Campaign is not accepting responses'; end if;
  if (select count(*) from public.campaign_submissions where campaign_id=cid)>=(select response_limit from public.campaigns where id=cid) then raise exception 'Campaign response limit reached'; end if;
  if revision<>p_expected_revision then raise exception 'Campaign version changed. Reload the page before submitting'; end if;
  if exists(select 1 from unnest(valid_ids) id where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id'=id::text)) or exists(select 1 from jsonb_object_keys(p_task_responses) key where not exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where t->>'id'=key)) then raise exception 'Invalid campaign task'; end if;
  if exists(select 1 from jsonb_array_elements(snapshot->'tasks') t where (t->>'required')::boolean and not ((t->>'id')::uuid=any(valid_ids))) then raise exception 'Complete all required tasks before submitting'; end if;
  if (select count(*) from public.campaign_submissions where campaign_id=cid and created_at>now()-interval '1 minute')>=20 then raise exception 'Campaign is receiving too many responses. Please try again in a minute' using errcode='P0001'; end if;
  if (select count(*) from public.campaign_submissions where campaign_id=cid)>=10000 then raise exception 'Campaign response limit reached'; end if;
  insert into public.campaign_submissions(campaign_id,workspace_id,participant_name,participant_contact,completed_task_ids,feedback,campaign_revision,task_snapshot,request_id,request_fingerprint,task_responses,consent_at)
  values(cid,wid,trim(coalesce(p_participant_name,'')),trim(coalesce(p_participant_contact,'')),valid_ids,trim(p_feedback),revision,snapshot->'tasks',p_request_id,fingerprint,p_task_responses,now()) returning id into sub_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(wid,null,'campaign.submission',cid);
  return sub_id;
end; $$;
revoke all on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean) from public;
grant execute on function public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean) to anon,authenticated;

create or replace function public.create_project(p_workspace_id uuid,p_name text,p_slug text,p_description text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare pid uuid; project_cap integer;
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  select coalesce(w.project_limit_override,p.project_limit) into project_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=p_workspace_id for update of w;
  if (select count(*) from public.projects where workspace_id=p_workspace_id)>=project_cap then raise exception 'Project limit reached'; end if;
  insert into public.projects(workspace_id,name,slug,description,created_by) values(p_workspace_id,trim(p_name),p_slug,p_description,auth.uid()) returning id into pid;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'project.created',pid);
  return pid;
end; $$;

create or replace function public.invite_member(p_workspace_id uuid,p_email text,p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare iid uuid; member_cap integer;
begin
  if not private.has_role(p_workspace_id,array['owner','admin']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_role not in ('admin','member','viewer') then raise exception 'Invalid role'; end if;
  select coalesce(w.member_limit_override,p.member_limit) into member_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=p_workspace_id for update of w;
  update public.workspace_invitations set status='revoked' where workspace_id=p_workspace_id and status='pending' and expires_at<=now();
  if (select count(*) from public.workspace_memberships where workspace_id=p_workspace_id)+(select count(*) from public.workspace_invitations where workspace_id=p_workspace_id and status='pending')>=member_cap then raise exception 'Seat limit reached'; end if;
  insert into public.workspace_invitations(workspace_id,email,role,invited_by) values(p_workspace_id,lower(trim(p_email)),p_role,auth.uid()) returning id into iid;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'member.invited',iid);
  return iid;
end; $$;

create or replace function public.accept_invitation(p_invitation_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invitation public.workspace_invitations; member_cap integer;
begin
  if not public.has_early_access() then raise exception 'Access denied' using errcode='42501'; end if;
  select * into invitation from public.workspace_invitations where id=p_invitation_id and status='pending' and expires_at>now() and email=private.current_email() for update;
  if not found then raise exception 'Invitation unavailable' using errcode='42501'; end if;
  select coalesce(w.member_limit_override,p.member_limit) into member_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=invitation.workspace_id and w.status='active' for update of w;
  if not found then raise exception 'Workspace unavailable' using errcode='42501'; end if;
  if (select count(*) from public.workspace_memberships where workspace_id=invitation.workspace_id)>=member_cap then raise exception 'Seat limit reached'; end if;
  insert into public.workspace_memberships(workspace_id,user_id,role) values(invitation.workspace_id,auth.uid(),invitation.role) on conflict do nothing;
  update public.workspace_invitations set status='accepted' where id=p_invitation_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(invitation.workspace_id,auth.uid(),'member.joined',auth.uid());
  return invitation.workspace_id;
end; $$;

create or replace function public.reserve_ai_budget(p_workspace_id uuid,p_feature_key text,p_units integer default 1) returns boolean
language plpgsql security definer set search_path = '' as $$
declare ai_cap integer; ai_used integer;
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_units<=0 or p_units>100 then raise exception 'Invalid usage units'; end if;
  select coalesce(w.ai_request_limit_override,p.ai_request_limit) into ai_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=p_workspace_id for update of w;
  if not found then raise exception 'Workspace not found' using errcode='42501'; end if;
  select coalesce(sum(units),0)::integer into ai_used from public.usage_events where workspace_id=p_workspace_id;
  if ai_used+p_units>ai_cap then return false; end if;
  insert into public.usage_events(workspace_id,actor_id,feature_key,units) values(p_workspace_id,auth.uid(),p_feature_key,p_units);
  return true;
end; $$;

create or replace function public.create_campaign(p_workspace_id uuid,p_project_id uuid,p_title text,p_slug text,p_goal text default '',p_summary text default '',p_draft_source text default 'manual',p_tasks jsonb default '[]'::jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare cid uuid; task_item jsonb; idx integer:=0; campaign_cap integer;
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_draft_source not in ('manual','template') then raise exception 'AI draft provider is not enabled' using errcode='42501'; end if;
  if jsonb_typeof(coalesce(p_tasks,'[]'::jsonb))<>'array' or jsonb_array_length(coalesce(p_tasks,'[]'::jsonb))>12 then raise exception 'Invalid campaign tasks'; end if;
  select coalesce(w.campaign_limit_override,p.campaign_limit) into campaign_cap from public.workspaces w join public.plans p on p.key=w.plan_key where w.id=p_workspace_id for update of w;
  if not found then raise exception 'Workspace not found' using errcode='42501'; end if;
  if (select count(*) from public.campaigns where workspace_id=p_workspace_id)>=campaign_cap then raise exception 'Campaign limit reached'; end if;
  insert into public.campaigns(workspace_id,project_id,title,slug,goal,summary,draft_source,created_by) values(p_workspace_id,p_project_id,trim(p_title),p_slug,trim(coalesce(p_goal,'')),trim(coalesce(p_summary,'')),p_draft_source,auth.uid()) returning id into cid;
  for task_item in select * from jsonb_array_elements(coalesce(p_tasks,'[]'::jsonb)) loop
    insert into public.campaign_tasks(campaign_id,workspace_id,position,kind,title,instruction,required) values(cid,p_workspace_id,idx,coalesce(nullif(task_item->>'kind',''),'action'),trim(coalesce(task_item->>'title','')),trim(coalesce(task_item->>'instruction','')),coalesce((task_item->>'required')::boolean,true));
    idx:=idx+1;
  end loop;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'campaign.created',cid);
  return cid;
end; $$;

create or replace function public.admin_overview() returns jsonb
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
    'plans',(select coalesce(jsonb_agg(jsonb_build_object('key',key,'project_limit',project_limit,'member_limit',member_limit,'ai_request_limit',ai_request_limit,'campaign_limit',campaign_limit) order by key),'[]'::jsonb) from public.plans)
  );
end; $$;

create or replace function public.admin_directory(p_section text,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare items jsonb; total bigint; page integer:=greatest(1,least(coalesce(p_page,1),10000));
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_section='users' then
    select count(*) into total from auth.users;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select u.id,u.email,u.email_confirmed_at is not null as confirmed,coalesce(a.enabled,false) as approved,
        exists(select 1 from private.platform_admins pa where pa.user_id=u.id and pa.enabled) as platform_admin,u.last_sign_in_at,
        (select coalesce(jsonb_agg(jsonb_build_object('workspace_id',w.id,'workspace_name',w.name,'workspace_slug',w.slug,'role',m.role) order by w.name),'[]'::jsonb)
          from public.workspace_memberships m join public.workspaces w on w.id=m.workspace_id where m.user_id=u.id) as workspaces
      from auth.users u left join private.early_access a on a.email=lower(u.email)
      order by u.created_at desc,u.id limit 20 offset (page-1)*20
    ) row;
  elsif p_section='workspaces' then
    select count(*) into total from public.workspaces;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select w.id,w.name,w.slug,w.plan_key,w.status,w.project_limit_override,w.member_limit_override,w.ai_request_limit_override,w.campaign_limit_override,
        coalesce(w.project_limit_override,p.project_limit) as effective_project_limit,
        coalesce(w.member_limit_override,p.member_limit) as effective_member_limit,
        coalesce(w.ai_request_limit_override,p.ai_request_limit) as effective_ai_limit,
        coalesce(w.campaign_limit_override,p.campaign_limit) as effective_campaign_limit,
        (select count(*) from public.workspace_memberships m where m.workspace_id=w.id) as members,
        (select count(*) from public.projects pr where pr.workspace_id=w.id) as projects,
        (select count(*) from public.campaigns c where c.workspace_id=w.id) as campaigns,
        coalesce((select f.enabled from public.workspace_features f where f.workspace_id=w.id and f.feature_key='ai_campaigns'),false) as ai_enabled,
        (select coalesce(sum(u.units),0) from public.usage_events u where u.workspace_id=w.id) as ai_units,
        greatest(coalesce(w.ai_request_limit_override,p.ai_request_limit)-coalesce((select sum(u.units) from public.usage_events u where u.workspace_id=w.id),0),0) as ai_units_remaining,
        (select count(*) from public.ai_draft_requests r where r.workspace_id=w.id and r.status='failed') as failed_ai_requests,
        (select coalesce(jsonb_agg(jsonb_build_object('user_id',u.id,'email',u.email,'display_name',pr.display_name,'role',m.role,'joined_at',m.created_at,'last_sign_in_at',u.last_sign_in_at) order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end,lower(u.email)),'[]'::jsonb)
          from public.workspace_memberships m join auth.users u on u.id=m.user_id left join public.profiles pr on pr.id=u.id where m.workspace_id=w.id) as member_rows,
        (select coalesce(jsonb_agg(jsonb_build_object('event_type',e.event_type,'actor_email',u.email,'created_at',e.created_at) order by e.created_at desc),'[]'::jsonb)
          from (select * from public.audit_events e where e.workspace_id=w.id order by e.created_at desc limit 8) e left join auth.users u on u.id=e.actor_id) as recent_activity,
        (select u.email from public.workspace_memberships m join auth.users u on u.id=m.user_id where m.workspace_id=w.id and m.role='owner' order by m.created_at limit 1) as owner_email
      from public.workspaces w join public.plans p on p.key=w.plan_key
      order by w.created_at desc,w.id limit 20 offset (page-1)*20
    ) row;
  elsif p_section='campaigns' then
    select count(*) into total from public.campaigns;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select c.id,c.title,c.status,c.published_revision,w.name as workspace_name,
        (select count(*) from public.campaign_submissions s where s.campaign_id=c.id) as responses
      from public.campaigns c join public.workspaces w on w.id=c.workspace_id
      order by c.updated_at desc,c.id limit 20 offset (page-1)*20
    ) row;
  elsif p_section='plans' then
    select count(*) into total from public.plans;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select p.key,p.project_limit,p.member_limit,p.ai_request_limit,p.campaign_limit,
        (select count(*) from public.workspaces w where w.plan_key=p.key) as assigned_workspaces
      from public.plans p order by p.key limit 20 offset (page-1)*20
    ) row;
  elsif p_section='audit' then
    select count(*) into total from private.admin_events;
    select coalesce(jsonb_agg(to_jsonb(row)),'[]'::jsonb) into items from (
      select id,actor_id,action,target_id,details,created_at from private.admin_events order by id desc limit 20 offset (page-1)*20
    ) row;
  else raise exception 'Unknown admin section'; end if;
  return jsonb_build_object('rows',items,'total',total,'page',page,'page_size',20);
end; $$;

create function public.admin_update_workspace(p_workspace_id uuid,p_plan_key text,p_ai_enabled boolean,p_project_override integer,p_member_override integer,p_ai_override integer,p_campaign_override integer,p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_ai_enabled is null or p_status not in ('active','suspended') or not exists(select 1 from public.plans where key=p_plan_key)
    or (p_project_override is not null and p_project_override not between 1 and 100)
    or (p_member_override is not null and p_member_override not between 1 and 1000)
    or (p_ai_override is not null and p_ai_override not between 0 and 100000)
    or (p_campaign_override is not null and p_campaign_override not between 1 and 1000) then raise exception 'Invalid workspace settings'; end if;
  update public.workspaces set plan_key=p_plan_key,status=p_status,project_limit_override=p_project_override,member_limit_override=p_member_override,ai_request_limit_override=p_ai_override,campaign_limit_override=p_campaign_override where id=p_workspace_id;
  if not found then raise exception 'Workspace not found'; end if;
  insert into public.workspace_features(workspace_id,feature_key,enabled) values(p_workspace_id,'ai_campaigns',p_ai_enabled)
    on conflict(workspace_id,feature_key) do update set enabled=excluded.enabled;
  insert into private.admin_events(actor_id,action,target_id,details) values(auth.uid(),'workspace.settings_updated',p_workspace_id,jsonb_build_object('plan',p_plan_key,'ai_feature',p_ai_enabled,'project_override',p_project_override,'member_override',p_member_override,'ai_override',p_ai_override,'campaign_override',p_campaign_override,'status',p_status));
end; $$;

create function public.admin_upsert_plan(p_key text,p_project_limit integer,p_member_limit integer,p_ai_request_limit integer,p_campaign_limit integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_key is null or p_key !~ '^[a-z][a-z0-9_]{1,47}$' or p_project_limit not between 1 and 100 or p_member_limit not between 1 and 1000 or p_ai_request_limit not between 0 and 100000 or p_campaign_limit not between 1 and 1000 then raise exception 'Invalid plan definition'; end if;
  insert into public.plans(key,project_limit,member_limit,ai_request_limit,campaign_limit) values(p_key,p_project_limit,p_member_limit,p_ai_request_limit,p_campaign_limit)
  on conflict(key) do update set project_limit=excluded.project_limit,member_limit=excluded.member_limit,ai_request_limit=excluded.ai_request_limit,campaign_limit=excluded.campaign_limit;
  insert into private.admin_events(actor_id,action,target_id,details) values(auth.uid(),'plan.limits_updated',null,jsonb_build_object('plan',p_key,'projects',p_project_limit,'members',p_member_limit,'ai_units',p_ai_request_limit,'campaigns',p_campaign_limit));
end; $$;

create function public.admin_set_membership_role(p_workspace_id uuid,p_user_id uuid,p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Access denied' using errcode='42501'; end if;
  if p_role not in ('admin','member','viewer') then raise exception 'Choose admin, member or viewer; ownership remains protected'; end if;
  perform 1 from public.workspace_memberships where workspace_id=p_workspace_id and user_id=p_user_id for update;
  if not found then raise exception 'Workspace membership not found'; end if;
  if exists(select 1 from public.workspace_memberships where workspace_id=p_workspace_id and user_id=p_user_id and role::text='owner') then raise exception 'Workspace owner role is protected'; end if;
  update public.workspace_memberships set role=p_role where workspace_id=p_workspace_id and user_id=p_user_id;
  insert into private.admin_events(actor_id,action,target_id,details) values(auth.uid(),'membership.role_updated',p_user_id,jsonb_build_object('workspace_id',p_workspace_id,'role',p_role));
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'member.platform_role_updated',p_user_id);
end; $$;

create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('schema_version',11,'admin_control_plane',to_regprocedure('public.admin_update_workspace(uuid,text,boolean,integer,integer,integer,integer,text)') is not null,'campaign_operations',to_regprocedure('public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer)') is not null,'audience_insights',to_regprocedure('public.workspace_campaign_insights(uuid)') is not null,'platform_admin_pipeline',exists(select 1 from private.platform_admins where enabled),'ai_draft_pipeline',exists(select 1 from public.ai_draft_requests),'campaign_snapshots',exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),'participation_guards',to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null,'logo_bucket',exists(select 1 from storage.buckets where id='workspace-logos' and public=true),'rls_enabled',not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity));
$$;

revoke all on function public.admin_overview(),public.admin_directory(text,integer),public.admin_update_workspace(uuid,text,boolean,integer,integer,integer,integer,text),public.admin_upsert_plan(text,integer,integer,integer,integer),public.admin_set_membership_role(uuid,uuid,text) from public,anon;
grant execute on function public.admin_overview(),public.admin_directory(text,integer),public.admin_update_workspace(uuid,text,boolean,integer,integer,integer,integer,text),public.admin_upsert_plan(text,integer,integer,integer,integer),public.admin_set_membership_role(uuid,uuid,text) to authenticated;

commit;

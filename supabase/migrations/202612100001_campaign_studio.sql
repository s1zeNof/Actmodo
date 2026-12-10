begin;
alter table public.workspaces add column logo_path text;
alter table public.campaigns add column published_snapshot jsonb;
alter table public.campaigns add column published_slug text;
alter table public.campaigns add column published_revision integer not null default 0;
create unique index campaign_public_slug on public.campaigns(workspace_id,published_slug) where published_slug is not null;
alter table public.campaign_submissions add column campaign_revision integer not null default 0;
alter table public.campaign_submissions add column task_snapshot jsonb not null default '[]';
alter table public.campaign_submissions add column review_status text not null default 'new' check(review_status in ('new','reviewed','needs_followup'));

-- Internal only: never expose draft snapshots to public callers.
create function public.get_campaign_draft_snapshot(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('campaign', jsonb_build_object('id',c.id,'title',c.title,'slug',c.slug,'goal',c.goal,'summary',c.summary),
    'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'position',t.position,'kind',t.kind,'title',t.title,'instruction',t.instruction,'required',t.required) order by t.position)
      from public.campaign_tasks t where t.campaign_id=c.id),'[]'::jsonb))
  from public.campaigns c where c.id=p_id;
$$;
revoke all on function public.get_campaign_draft_snapshot(uuid) from public,anon,authenticated;
update public.campaigns set published_snapshot=public.get_campaign_draft_snapshot(id), published_slug=slug, published_revision=1 where status='published';
-- Best available historical task context for pre-migration submissions.
update public.campaign_submissions s set task_snapshot=coalesce(public.get_campaign_draft_snapshot(s.campaign_id)->'tasks','[]'::jsonb);

create or replace function public.get_published_campaign(p_workspace_slug text,p_campaign_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select c.published_snapshot || jsonb_build_object('workspace_name',w.name,'workspace_slug',w.slug,'workspace_logo_path',w.logo_path,'project_name',p.name,
    'campaign',(c.published_snapshot->'campaign') || jsonb_build_object('published_at',c.published_at,'revision',c.published_revision))
  from public.campaigns c join public.workspaces w on w.id=c.workspace_id
  join public.projects p on p.id=c.project_id and p.workspace_id=c.workspace_id
  where w.slug=lower(trim(p_workspace_slug)) and c.published_slug=lower(trim(p_campaign_slug)) and c.status='published';
$$;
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
end; $$;

create or replace function public.submit_campaign_entry(
  p_workspace_slug text,
  p_campaign_slug text,
  p_participant_name text,
  p_participant_contact text,
  p_completed_task_ids uuid[],
  p_feedback text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
  wid uuid;
  valid_ids uuid[];
  sub_id uuid;
  snapshot jsonb;
  revision integer;
begin
  select c.id, c.workspace_id, c.published_snapshot, c.published_revision into cid, wid, snapshot, revision
  from public.campaigns c
  join public.workspaces w on w.id = c.workspace_id
  where w.slug = lower(trim(p_workspace_slug))
    and c.published_slug = lower(trim(p_campaign_slug))
    and c.status = 'published';
  if not found then
    raise exception 'Campaign is not available' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct (t->>'id')::uuid), '{}'::uuid[]) into valid_ids
  from jsonb_array_elements(snapshot->'tasks') t
  where (t->>'id')::uuid = any(coalesce(p_completed_task_ids, '{}'::uuid[]));
  if exists(select 1 from jsonb_array_elements(snapshot->'tasks') t
    where (t->>'required')::boolean and not ((t->>'id')::uuid = any(valid_ids))) then
    raise exception 'Complete all required tasks before submitting';
  end if;
  insert into public.campaign_submissions(
    campaign_id, workspace_id, participant_name, participant_contact, completed_task_ids, feedback, campaign_revision, task_snapshot
  )
  values(
    cid,
    wid,
    trim(coalesce(p_participant_name, '')),
    trim(coalesce(p_participant_contact, '')),
    valid_ids,
    trim(p_feedback), revision, snapshot->'tasks'
  )
  returning id into sub_id;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(wid, null, 'campaign.submission', cid);

  return sub_id;
end; $$;


create function public.review_campaign_submission(p_workspace_id uuid,p_submission_id uuid,p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id,array['owner','admin','member']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_status not in ('new','reviewed','needs_followup') then raise exception 'Invalid review status'; end if;
  update public.campaign_submissions set review_status=p_status where id=p_submission_id and workspace_id=p_workspace_id;
  if not found then raise exception 'Submission not found' using errcode='42501'; end if;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'campaign.submission_reviewed',p_submission_id);
end; $$;
revoke all on function public.review_campaign_submission(uuid,uuid,text) from public,anon;
grant execute on function public.review_campaign_submission(uuid,uuid,text) to authenticated;
commit;

-- Campaigns vertical slice: drafts, tasks, controlled publishing, public participation & atomic AI budget ledger.
begin;

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  project_id uuid not null,
  title text not null check(char_length(trim(title)) between 2 and 120),
  slug text not null check(slug ~ '^[a-z0-9][a-z0-9-]{1,47}$'),
  goal text not null default '' check(char_length(goal) <= 500),
  summary text not null default '' check(char_length(summary) <= 2000),
  status text not null default 'draft' check(status in ('draft','published','archived')),
  draft_source text not null default 'manual' check(draft_source in ('manual','template','ai')),
  created_by uuid not null references auth.users,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(workspace_id, slug),
  unique(id, workspace_id),
  foreign key(project_id, workspace_id) references public.projects(id, workspace_id) on delete cascade
);
create index on public.campaigns(workspace_id, created_at desc);

create table public.campaign_tasks (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  workspace_id uuid not null references public.workspaces on delete cascade,
  position integer not null check(position >= 0 and position < 50),
  kind text not null default 'action' check(kind in ('learn','test','action','feedback')),
  title text not null check(char_length(trim(title)) between 2 and 120),
  instruction text not null default '' check(char_length(instruction) <= 1000),
  required boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key(campaign_id, workspace_id) references public.campaigns(id, workspace_id) on delete cascade
);
create index on public.campaign_tasks(campaign_id, position);

create table public.campaign_submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null,
  workspace_id uuid not null references public.workspaces on delete cascade,
  participant_name text not null default '' check(char_length(participant_name) <= 80),
  participant_contact text not null default '' check(char_length(participant_contact) <= 160),
  completed_task_ids uuid[] not null default '{}',
  feedback text not null check(char_length(trim(feedback)) between 2 and 2000),
  created_at timestamptz not null default now(),
  foreign key(campaign_id, workspace_id) references public.campaigns(id, workspace_id) on delete cascade
);
create index on public.campaign_submissions(campaign_id, created_at desc);

alter table public.campaigns enable row level security;
alter table public.campaign_tasks enable row level security;
alter table public.campaign_submissions enable row level security;

create policy campaigns_read on public.campaigns for select to authenticated using(private.has_role(workspace_id));
create policy campaign_tasks_read on public.campaign_tasks for select to authenticated using(private.has_role(workspace_id));
create policy campaign_submissions_read on public.campaign_submissions for select to authenticated using(private.has_role(workspace_id));

create function public.create_campaign(
  p_workspace_id uuid,
  p_project_id uuid,
  p_title text,
  p_slug text,
  p_goal text default '',
  p_summary text default '',
  p_draft_source text default 'manual',
  p_tasks jsonb default '[]'::jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
  task_item jsonb;
  idx integer := 0;
begin
  if not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_draft_source not in ('manual','template') then
    raise exception 'AI draft provider is not enabled' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_tasks, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_tasks, '[]'::jsonb)) > 12 then
    raise exception 'Invalid campaign tasks';
  end if;
  perform 1 from public.workspaces where id = p_workspace_id for update;
  if (select count(*) from public.campaigns where workspace_id = p_workspace_id) >= 25 then
    raise exception 'Campaign limit reached';
  end if;
  insert into public.campaigns(workspace_id, project_id, title, slug, goal, summary, draft_source, created_by)
  values(p_workspace_id, p_project_id, trim(p_title), p_slug, trim(coalesce(p_goal, '')), trim(coalesce(p_summary, '')), p_draft_source, auth.uid())
  returning id into cid;

  for task_item in select * from jsonb_array_elements(coalesce(p_tasks, '[]'::jsonb)) loop
    insert into public.campaign_tasks(campaign_id, workspace_id, position, kind, title, instruction, required)
    values(
      cid,
      p_workspace_id,
      idx,
      coalesce(nullif(task_item->>'kind', ''), 'action'),
      trim(coalesce(task_item->>'title', '')),
      trim(coalesce(task_item->>'instruction', '')),
      coalesce((task_item->>'required')::boolean, true)
    );
    idx := idx + 1;
  end loop;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.created', cid);
  return cid;
end; $$;

create function public.update_campaign(
  p_workspace_id uuid,
  p_campaign_id uuid,
  p_title text,
  p_slug text,
  p_goal text default '',
  p_summary text default '',
  p_tasks jsonb default '[]'::jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_status text;
  task_item jsonb;
  idx integer := 0;
  task_count integer;
begin
  if not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_tasks, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid campaign tasks';
  end if;
  task_count := jsonb_array_length(coalesce(p_tasks, '[]'::jsonb));
  if task_count > 12 then
    raise exception 'Task limit exceeded';
  end if;

  select status into current_status
  from public.campaigns
  where id = p_campaign_id and workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'Campaign not found' using errcode = '42501';
  end if;
  if current_status = 'published' and task_count = 0 then
    raise exception 'Published campaigns require at least one task';
  end if;

  update public.campaigns
  set title = trim(p_title),
      slug = p_slug,
      goal = trim(coalesce(p_goal, '')),
      summary = trim(coalesce(p_summary, '')),
      updated_at = now()
  where id = p_campaign_id and workspace_id = p_workspace_id;

  delete from public.campaign_tasks where campaign_id = p_campaign_id and workspace_id = p_workspace_id;

  for task_item in select * from jsonb_array_elements(coalesce(p_tasks, '[]'::jsonb)) loop
    insert into public.campaign_tasks(campaign_id, workspace_id, position, kind, title, instruction, required)
    values(
      p_campaign_id,
      p_workspace_id,
      idx,
      coalesce(nullif(task_item->>'kind', ''), 'action'),
      trim(coalesce(task_item->>'title', '')),
      trim(coalesce(task_item->>'instruction', '')),
      coalesce((task_item->>'required')::boolean, true)
    );
    idx := idx + 1;
  end loop;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.updated', p_campaign_id);
end; $$;

create function public.set_campaign_status(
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
      updated_at = now()
  where id = p_campaign_id and workspace_id = p_workspace_id;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.' || p_status, p_campaign_id);
end; $$;

create function public.reserve_ai_budget(
  p_workspace_id uuid,
  p_feature_key text,
  p_units integer default 1
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  ai_cap integer;
  ai_used integer;
begin
  if not private.has_role(p_workspace_id, array['owner','admin','member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_units <= 0 or p_units > 100 then
    raise exception 'Invalid usage units';
  end if;

  select p.ai_request_limit into ai_cap
  from public.workspaces w
  join public.plans p on p.key = w.plan_key
  where w.id = p_workspace_id
  for update of w;
  if not found then
    raise exception 'Workspace not found' using errcode = '42501';
  end if;

  select coalesce(sum(units), 0)::integer into ai_used
  from public.usage_events
  where workspace_id = p_workspace_id;

  if ai_used + p_units > ai_cap then
    return false;
  end if;

  insert into public.usage_events(workspace_id, actor_id, feature_key, units)
  values(p_workspace_id, auth.uid(), p_feature_key, p_units);
  return true;
end; $$;

create function public.get_published_campaign(
  p_workspace_slug text,
  p_campaign_slug text
) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'workspace_name', w.name,
    'workspace_slug', w.slug,
    'project_name', p.name,
    'campaign', jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'slug', c.slug,
      'goal', c.goal,
      'summary', c.summary,
      'published_at', c.published_at
    ),
    'tasks', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', t.id,
          'position', t.position,
          'kind', t.kind,
          'title', t.title,
          'instruction', t.instruction,
          'required', t.required
        )
        order by t.position
      )
      from public.campaign_tasks t
      where t.campaign_id = c.id and t.workspace_id = c.workspace_id
    ), '[]'::jsonb)
  )
  from public.campaigns c
  join public.workspaces w on w.id = c.workspace_id
  join public.projects p on p.id = c.project_id and p.workspace_id = c.workspace_id
  where w.slug = lower(trim(p_workspace_slug))
    and c.slug = lower(trim(p_campaign_slug))
    and c.status = 'published'
  limit 1;
$$;

create function public.submit_campaign_entry(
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
begin
  select c.id, c.workspace_id into cid, wid
  from public.campaigns c
  join public.workspaces w on w.id = c.workspace_id
  where w.slug = lower(trim(p_workspace_slug))
    and c.slug = lower(trim(p_campaign_slug))
    and c.status = 'published';
  if not found then
    raise exception 'Campaign is not available' using errcode = '42501';
  end if;

  select coalesce(array_agg(t.id), '{}'::uuid[]) into valid_ids
  from public.campaign_tasks t
  where t.campaign_id = cid
    and t.workspace_id = wid
    and t.id = any(coalesce(p_completed_task_ids, '{}'::uuid[]));

  if exists(
    select 1 from public.campaign_tasks t
    where t.campaign_id = cid
      and t.workspace_id = wid
      and t.required = true
      and not (t.id = any(valid_ids))
  ) then
    raise exception 'Complete all required tasks before submitting';
  end if;

  insert into public.campaign_submissions(
    campaign_id, workspace_id, participant_name, participant_contact, completed_task_ids, feedback
  )
  values(
    cid,
    wid,
    trim(coalesce(p_participant_name, '')),
    trim(coalesce(p_participant_contact, '')),
    valid_ids,
    trim(p_feedback)
  )
  returning id into sub_id;

  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(wid, null, 'campaign.submission', cid);

  return sub_id;
end; $$;

revoke all on public.campaigns, public.campaign_tasks, public.campaign_submissions from anon, authenticated;
grant select on public.campaigns, public.campaign_tasks, public.campaign_submissions to authenticated;

revoke all on function
  public.create_campaign(uuid,uuid,text,text,text,text,text,jsonb),
  public.update_campaign(uuid,uuid,text,text,text,text,jsonb),
  public.set_campaign_status(uuid,uuid,text),
  public.reserve_ai_budget(uuid,text,integer)
from public, anon;

grant execute on function
  public.create_campaign(uuid,uuid,text,text,text,text,text,jsonb),
  public.update_campaign(uuid,uuid,text,text,text,text,jsonb),
  public.set_campaign_status(uuid,uuid,text),
  public.reserve_ai_budget(uuid,text,integer)
to authenticated;

revoke all on function
  public.get_published_campaign(text,text),
  public.submit_campaign_entry(text,text,text,text,uuid[],text)
from public;

grant execute on function
  public.get_published_campaign(text,text),
  public.submit_campaign_entry(text,text,text,text,uuid[],text)
to anon, authenticated;

commit;

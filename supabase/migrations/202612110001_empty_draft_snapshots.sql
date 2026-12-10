-- Saving an empty draft is safe even while an earlier snapshot remains published.
begin;
create or replace function public.update_campaign(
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

commit;

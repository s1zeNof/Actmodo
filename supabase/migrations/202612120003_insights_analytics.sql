begin;

create or replace function public.workspace_campaign_insights_filtered(
  p_workspace_id uuid,
  p_days integer default 30,
  p_campaign_id uuid default null,
  p_from_date date default null,
  p_to_date date default null
) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  v_from date;
  v_to date;
  v_days integer;
  v_prev_from date;
  v_prev_to date;
  result jsonb;
begin
  if not private.has_role(p_workspace_id) then
    raise exception 'Access denied' using errcode='42501';
  end if;

  if p_from_date is not null and p_to_date is not null then
    if p_from_date > p_to_date or (p_to_date - p_from_date) > 364 then
      raise exception 'Invalid date range';
    end if;
    v_from := p_from_date;
    v_to := p_to_date;
    v_days := (v_to - v_from) + 1;
  else
    v_days := case when p_days in (7, 14, 30, 90) then p_days else 30 end;
    v_to := (now() at time zone 'UTC')::date;
    v_from := v_to - (v_days - 1);
  end if;

  v_prev_to := v_from - 1;
  v_prev_from := v_prev_to - (v_days - 1);

  with responses as (
    select *
    from public.campaign_submissions
    where workspace_id = p_workspace_id
      and (created_at at time zone 'UTC')::date between v_from and v_to
      and (p_campaign_id is null or campaign_id = p_campaign_id)
  ),
  prev_responses as (
    select id, campaign_id, created_at
    from public.campaign_submissions
    where workspace_id = p_workspace_id
      and (created_at at time zone 'UTC')::date between v_prev_from and v_prev_to
      and (p_campaign_id is null or campaign_id = p_campaign_id)
  ),
  campaign_options as (
    select id, title, status
    from public.campaigns
    where workspace_id = p_workspace_id
    order by created_at desc, id
    limit 100
  ),
  prev_by_campaign as (
    select campaign_id, count(*) as prev_responses
    from prev_responses
    group by campaign_id
  ),
  campaign_rows as (
    select
      c.id,
      c.title,
      c.status,
      count(s.id) as responses,
      count(s.id) filter (where s.review_status = 'new') as new_responses,
      count(s.id) filter (where s.review_status = 'reviewed') as reviewed,
      count(s.id) filter (where s.review_status = 'needs_followup') as followup,
      coalesce(p.prev_responses, 0) as prev_responses,
      max(s.created_at) as last_response
    from public.campaigns c
    left join responses s on s.campaign_id = c.id
    left join prev_by_campaign p on p.campaign_id = c.id
    where c.workspace_id = p_workspace_id
      and (p_campaign_id is null or c.id = p_campaign_id)
    group by c.id, p.prev_responses
    order by max(s.created_at) desc nulls last, count(s.id) desc, c.id
    limit 100
  ),
  days as (
    select
      (v_from + idx) as day,
      (v_prev_from + idx) as prev_day
    from generate_series(0, v_days - 1) as idx
  ),
  cur_daily as (
    select (created_at at time zone 'UTC')::date as day, count(*) as responses
    from responses
    group by 1
  ),
  prev_daily as (
    select (created_at at time zone 'UTC')::date as day, count(*) as responses
    from prev_responses
    group by 1
  ),
  daily as (
    select
      d.day,
      coalesce(c.responses, 0) as responses,
      coalesce(p.responses, 0) as prev_responses
    from days d
    left join cur_daily c on c.day = d.day
    left join prev_daily p on p.day = d.prev_day
    order by d.day
  ),
  tasks as (
    select
      s.campaign_id,
      c.title as campaign_title,
      s.campaign_revision,
      t->>'id' as task_id,
      t->>'title' as title,
      count(*) as submissions,
      count(*) filter (where (t->>'id')::uuid = any(s.completed_task_ids)) as completed,
      count(*) filter (where s.review_status = 'new') as new_responses,
      count(*) filter (where s.review_status = 'reviewed') as reviewed,
      count(*) filter (where s.review_status = 'needs_followup') as followup
    from responses s
    join public.campaigns c on c.id = s.campaign_id
    cross join lateral jsonb_array_elements(s.task_snapshot) t
    group by s.campaign_id, c.title, s.campaign_revision, t->>'id', t->>'title'
    order by s.campaign_id, s.campaign_revision desc, t->>'id'
    limit 200
  )
  select jsonb_build_object(
    'range', jsonb_build_object(
      'from_date', v_from,
      'to_date', v_to,
      'days', v_days,
      'prev_from_date', v_prev_from,
      'prev_to_date', v_prev_to,
      'campaign_id', p_campaign_id
    ),
    'summary', (
      select jsonb_build_object(
        'responses', count(*),
        'new_responses', count(*) filter (where review_status = 'new'),
        'reviewed', count(*) filter (where review_status = 'reviewed'),
        'followup', count(*) filter (where review_status = 'needs_followup'),
        'prev_responses', (select count(*) from prev_responses)
      )
      from responses
    ),
    'campaign_count', (
      select count(*)
      from public.campaigns
      where workspace_id = p_workspace_id
        and (p_campaign_id is null or id = p_campaign_id)
    ),
    'campaign_options', (select coalesce(jsonb_agg(to_jsonb(campaign_options)), '[]') from campaign_options),
    'campaigns', (select coalesce(jsonb_agg(to_jsonb(campaign_rows)), '[]') from campaign_rows),
    'daily', (select coalesce(jsonb_agg(to_jsonb(daily)), '[]') from daily),
    'tasks', (select coalesce(jsonb_agg(to_jsonb(tasks)), '[]') from tasks)
  ) into result;

  return result;
end; $$;

revoke all on function public.workspace_campaign_insights_filtered(uuid,integer,uuid,date,date) from public,anon;
grant execute on function public.workspace_campaign_insights_filtered(uuid,integer,uuid,date,date) to authenticated;

create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'schema_version', 13,
    'insights_analytics', to_regprocedure('public.workspace_campaign_insights_filtered(uuid,integer,uuid,date,date)') is not null,
    'account_controls', to_regprocedure('public.admin_set_account_status(uuid,text,text)') is not null,
    'admin_control_plane', to_regprocedure('public.admin_update_workspace(uuid,text,boolean,integer,integer,integer,integer,text)') is not null,
    'campaign_operations', to_regprocedure('public.set_campaign_intake(uuid,uuid,timestamptz,timestamptz,boolean,integer)') is not null,
    'audience_insights', to_regprocedure('public.workspace_campaign_insights(uuid)') is not null,
    'platform_admin_pipeline', exists(select 1 from private.platform_admins where enabled),
    'ai_draft_pipeline', exists(select 1 from public.ai_draft_requests),
    'campaign_snapshots', exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='published_revision'),
    'participation_guards', to_regprocedure('public.submit_campaign_entry(text,text,text,text,uuid[],text,integer,uuid,jsonb,boolean)') is not null,
    'logo_bucket', exists(select 1 from storage.buckets where id='workspace-logos' and public=true),
    'rls_enabled', not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('workspaces','workspace_memberships','campaigns','campaign_tasks','campaign_submissions') and not c.relrowsecurity)
  );
$$;

commit;

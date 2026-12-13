begin;

alter table public.campaigns
  add column if not exists theme_config jsonb not null default '{}';

alter table public.workspaces
  add column if not exists default_theme_config jsonb not null default '{}';

-- Freeze theme_config inside published_snapshot whenever a campaign is published.
create or replace function public.get_campaign_draft_snapshot(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'campaign', jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'slug', c.slug,
      'goal', c.goal,
      'summary', c.summary,
      'theme_config', coalesce(c.theme_config, '{}'::jsonb)
    ),
    'tasks', coalesce(
      (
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
        where t.campaign_id = c.id
      ),
      '[]'::jsonb
    )
  )
  from public.campaigns c
  where c.id = p_id;
$$;
revoke all on function public.get_campaign_draft_snapshot(uuid) from public,anon,authenticated;

create or replace function public.set_campaign_theme(
  p_workspace_id uuid,
  p_campaign_id uuid,
  p_theme_config jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id, array['owner', 'admin', 'member']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_theme_config is null
    or jsonb_typeof(p_theme_config) <> 'object'
    or octet_length(p_theme_config::text) > 16384 then
    raise exception 'Invalid campaign theme';
  end if;
  update public.campaigns
  set theme_config = p_theme_config,
      updated_at = now()
  where id = p_campaign_id
    and workspace_id = p_workspace_id;
  if not found then
    raise exception 'Campaign not found';
  end if;
  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'campaign.theme_updated', p_campaign_id);
end; $$;

create or replace function public.set_workspace_brand_kit(
  p_workspace_id uuid,
  p_theme_config jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id, array['owner', 'admin']) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_theme_config is null
    or jsonb_typeof(p_theme_config) <> 'object'
    or octet_length(p_theme_config::text) > 16384 then
    raise exception 'Invalid workspace brand kit';
  end if;
  update public.workspaces
  set default_theme_config = p_theme_config
  where id = p_workspace_id;
  if not found then
    raise exception 'Workspace not found';
  end if;
  insert into public.audit_events(workspace_id, actor_id, event_type, entity_id)
  values(p_workspace_id, auth.uid(), 'workspace.brand_kit_updated', p_workspace_id);
end; $$;

revoke all on function public.set_campaign_theme(uuid,uuid,jsonb), public.set_workspace_brand_kit(uuid,jsonb) from public,anon;
grant execute on function public.set_campaign_theme(uuid,uuid,jsonb), public.set_workspace_brand_kit(uuid,jsonb) to authenticated;

create or replace function public.mvp_readiness() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'schema_version', 15,
    'campaign_themes', to_regprocedure('public.set_campaign_theme(uuid,uuid,jsonb)') is not null,
    'task_outcomes', exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaign_submissions' and column_name='task_outcomes'),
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

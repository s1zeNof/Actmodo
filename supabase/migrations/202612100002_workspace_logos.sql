begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('workspace-logos','workspace-logos',true,2097152,array['image/webp'])
on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/webp'];

create function public.can_manage_workspace_logo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
    then private.has_role(split_part(p_name,'/',1)::uuid,array['owner','admin']) else false end;
$$;
revoke all on function public.can_manage_workspace_logo(text) from public,anon;
grant execute on function public.can_manage_workspace_logo(text) to authenticated;
create policy workspace_logo_insert on storage.objects for insert to authenticated
  with check(bucket_id='workspace-logos' and public.can_manage_workspace_logo(name));
create policy workspace_logo_select on storage.objects for select to authenticated
  using(bucket_id='workspace-logos' and public.can_manage_workspace_logo(name));
create policy workspace_logo_delete on storage.objects for delete to authenticated
  using(bucket_id='workspace-logos' and public.can_manage_workspace_logo(name));

create function public.set_workspace_logo(p_workspace_id uuid,p_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(p_workspace_id,array['owner','admin']) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_path is not null and (not public.can_manage_workspace_logo(p_path) or split_part(p_path,'/',1)<>p_workspace_id::text or not exists(
    select 1 from storage.objects where bucket_id='workspace-logos' and name=p_path
  )) then raise exception 'Invalid workspace logo'; end if;
  update public.workspaces set logo_path=p_path where id=p_workspace_id;
  insert into public.audit_events(workspace_id,actor_id,event_type,entity_id) values(p_workspace_id,auth.uid(),'workspace.logo_updated',p_workspace_id);
end; $$;
revoke all on function public.set_workspace_logo(uuid,text) from public,anon;
grant execute on function public.set_workspace_logo(uuid,text) to authenticated;
commit;

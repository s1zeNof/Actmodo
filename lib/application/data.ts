import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { supabaseServer } from "../supabase/server";
import { applicationConfig } from "./config";
export const requireUser = cache(async () => {
  const config = applicationConfig();
  if (!config.enabled || !config.configured) redirect("/app");
  const db = await supabaseServer();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) redirect("/app/login");
  const access = await db.rpc("has_early_access");
  if (access.error)
    throw new Error(
      "Early Access verification is unavailable. Check the database migration.",
    );
  if (!access.data) redirect("/app/access");
  return { db, user };
});
export type Workspace = {
  id: string;
  name: string;
  slug: string;
  plan_key: string;
};
export type Project = {
  id: string;
  workspace_id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
};
export type Source = {
  id: string;
  workspace_id: string;
  project_id: string;
  title: string;
  kind: string;
  content: string;
  created_at: string;
};
export type Event = { id: number; event_type: string; created_at: string };
function checked<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || !result.data)
    throw new Error("Workspace data is unavailable. Please retry.");
  return result.data;
}
export const workspaceList = cache(async () => {
  const { db } = await requireUser();
  return checked(
    await db
      .from("workspaces")
      .select("id,name,slug,plan_key")
      .order("created_at"),
  ) as Workspace[];
});
export const requireWorkspace = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { db, user } = await requireUser();
  const member = await db
    .from("workspace_memberships")
    .select("role")
    .eq("workspace_id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (member.error) throw new Error("Workspace access could not be verified.");
  if (!member.data) notFound();
  const workspace = checked(
    await db
      .from("workspaces")
      .select("id,name,slug,plan_key")
      .eq("id", id)
      .single(),
  ) as Workspace;
  return { db, user, workspace, role: member.data.role as string };
});
export const workspaceData = cache(async (id: string) => {
  const access = await requireWorkspace(id);
  const [projects, sources, events, members, profile, plan] = await Promise.all(
    [
      access.db
        .from("projects")
        .select("*")
        .eq("workspace_id", id)
        .order("created_at"),
      access.db
        .from("knowledge_sources")
        .select("*")
        .eq("workspace_id", id)
        .order("created_at", { ascending: false }),
      access.db
        .from("audit_events")
        .select("id,event_type,created_at")
        .eq("workspace_id", id)
        .order("created_at", { ascending: false })
        .limit(8),
      access.db
        .from("workspace_memberships")
        .select("user_id,role")
        .eq("workspace_id", id),
      access.db
        .from("profiles")
        .select("display_name")
        .eq("id", access.user.id)
        .maybeSingle(),
      access.db
        .from("plans")
        .select("project_limit,member_limit,ai_request_limit")
        .eq("key", access.workspace.plan_key)
        .single(),
    ],
  );
  return {
    ...access,
    projects: checked(projects) as Project[],
    sources: checked(sources) as Source[],
    events: checked(events) as Event[],
    members: checked(members) as { user_id: string; role: string }[],
    displayName: profile.data?.display_name || "Your account",
    plan: checked(plan) as {
      project_limit: number;
      member_limit: number;
      ai_request_limit: number;
    },
  };
});

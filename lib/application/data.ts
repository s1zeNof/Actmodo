import "server-only";
import { workspaceLogoUrl } from "./logo-url";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { supabasePublic, supabaseServer } from "../supabase/server";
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
  logo_path?: string | null;
  logo_url?: string | null;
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
export type Campaign = {
  id: string;
  workspace_id: string;
  project_id: string;
  title: string;
  slug: string;
  goal: string;
  summary: string;
  status: "draft" | "published" | "archived";
  draft_source: "manual" | "template" | "ai";
  published_at: string | null;
  published_slug: string | null;
  published_revision: number;
  created_at: string;
  updated_at: string;
};
export type CampaignTask = {
  id: string;
  campaign_id: string;
  position: number;
  kind: "learn" | "test" | "action" | "feedback";
  title: string;
  instruction: string;
  required: boolean;
};
export type CampaignSubmission = {
  id: string;
  campaign_id: string;
  review_status: "new" | "reviewed" | "needs_followup";
  campaign_revision: number;
  task_snapshot: { id: string; title: string }[];
  participant_name: string;
  participant_contact: string;
  completed_task_ids: string[];
  feedback: string;
  created_at: string;
};
export type PublishedCampaign = {
  workspace_name: string;
  workspace_logo_path?: string | null;
  workspace_slug: string;
  project_name: string;
  campaign: {
    id: string;
    title: string;
    slug: string;
    goal: string;
    summary: string;
    published_at: string | null;
  };
  tasks: Omit<CampaignTask, "campaign_id">[];
};
function checked<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || !result.data)
    throw new Error("Workspace data is unavailable. Please retry.");
  return result.data;
}
function workspaceIdentity(row: Workspace): Workspace {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan_key: row.plan_key,
    logo_path: row.logo_path || null,
    logo_url: workspaceLogoUrl(row.logo_path, process.env.SUPABASE_URL),
  };
}
export const workspaceList = cache(async () => {
  const { db } = await requireUser();
  const rows = checked(
    await db.from("workspaces").select("*").order("created_at"),
  ) as Workspace[];
  return rows.map(workspaceIdentity);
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
    await db.from("workspaces").select("*").eq("id", id).single(),
  ) as Workspace;
  return {
    db,
    user,
    workspace: workspaceIdentity(workspace),
    role: member.data.role as string,
  };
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
export const workspaceCampaigns = cache(async (id: string) => {
  const access = await requireWorkspace(id);
  const [campaigns, tasks, submissions] = await Promise.all([
    access.db
      .from("campaigns")
      .select("*")
      .eq("workspace_id", id)
      .order("updated_at", { ascending: false }),
    access.db
      .from("campaign_tasks")
      .select("id,campaign_id")
      .eq("workspace_id", id),
    access.db
      .from("campaign_submissions")
      .select("id,campaign_id")
      .eq("workspace_id", id),
  ]);
  return {
    campaigns: checked(campaigns) as Campaign[],
    taskRows: checked(tasks) as { id: string; campaign_id: string }[],
    submissionRows: checked(submissions) as {
      id: string;
      campaign_id: string;
    }[],
  };
});
export const workspaceCampaignDetail = cache(
  async (workspaceId: string, campaignId: string) => {
    if (!/^[0-9a-f-]{36}$/i.test(campaignId)) notFound();
    const access = await requireWorkspace(workspaceId);
    const [campaign, tasks, submissions] = await Promise.all([
      access.db
        .from("campaigns")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("id", campaignId)
        .maybeSingle(),
      access.db
        .from("campaign_tasks")
        .select("id,campaign_id,position,kind,title,instruction,required")
        .eq("workspace_id", workspaceId)
        .eq("campaign_id", campaignId)
        .order("position"),
      access.db
        .from("campaign_submissions")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (campaign.error)
      throw new Error("Campaign data is unavailable. Please retry.");
    if (!campaign.data) notFound();
    return {
      ...access,
      campaign: campaign.data as Campaign,
      tasks: checked(tasks) as CampaignTask[],
      submissions: (checked(submissions) as CampaignSubmission[]).map(
        (row) => ({
          ...row,
          review_status: row.review_status || "new",
          campaign_revision: row.campaign_revision || 0,
          task_snapshot: row.task_snapshot || [],
        }),
      ),
    };
  },
);
export const publishedCampaign = cache(
  async (workspaceSlug: string, campaignSlug: string) => {
    const config = applicationConfig();
    if (!config.enabled || !config.configured) return null;
    if (
      !/^[a-z0-9][a-z0-9-]{1,47}$/.test(workspaceSlug) ||
      !/^[a-z0-9][a-z0-9-]{1,47}$/.test(campaignSlug)
    )
      return null;
    const db = supabasePublic();
    const { data, error } = await db.rpc("get_published_campaign", {
      p_workspace_slug: workspaceSlug,
      p_campaign_slug: campaignSlug,
    });
    if (error || !data) return null;
    return data as PublishedCampaign;
  },
);

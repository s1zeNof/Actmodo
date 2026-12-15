import "server-only";
import { userAvatarUrl, workspaceLogoUrl } from "./logo-url";
import {
  PROFILE_INTEREST_KEYS,
  PROFILE_LANGUAGE_CODES,
  type ProfileInterestKey,
  type ProfileLanguageCode,
} from "./profile-validation";
import type { ReferralSummary } from "./referrals";
import { responseQuery } from "./responses";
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
  default_theme_config?: Record<string, unknown> | null;
  ai_request_limit_override?: number | null;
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
  starts_at?: string | null;
  ends_at?: string | null;
  responses_paused?: boolean;
  response_limit?: number;
  id: string;
  workspace_id: string;
  project_id: string;
  title: string;
  slug: string;
  goal: string;
  summary: string;
  theme_config?: Record<string, unknown> | null;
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
  kind:
    | "learn"
    | "test"
    | "action"
    | "feedback"
    | "quiz"
    | "poll"
    | "rating"
    | "proof"
    | "bug_report";
  title: string;
  instruction: string;
  required: boolean;
  config?: {
    options?: string[];
    correctOptionIndex?: number;
    scale?: 5 | 10;
    lowLabel?: string;
    highLabel?: string;
    proofKind?: "url" | "tx_hash" | "text";
    proofPlaceholder?: string;
    links?: {
      label: string;
      url: string;
      newTab?: boolean;
      style?: "primary" | "secondary";
    }[];
  } | null;
};
export type CampaignSubmission = {
  id: string;
  campaign_id: string;
  review_status: "new" | "reviewed" | "needs_followup";
  campaign_revision: number;
  task_snapshot: { id: string; title: string }[];
  task_responses?: Record<string, string>;
  task_outcomes?: Record<string, "done" | "stuck" | "skipped">;
  consent_at?: string | null;
  participant_name: string;
  participant_contact: string;
  completed_task_ids: string[];
  feedback: string;
  created_at: string;
};
export type PublishedCampaign = {
  intake?: {
    state: "open" | "paused" | "ended" | "full";
    starts_at: string | null;
    ends_at: string | null;
  };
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
    theme_config?: Record<string, unknown> | null;
    published_at: string | null;
    revision: number;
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
    default_theme_config: row.default_theme_config || null,
    ai_request_limit_override:
      typeof row.ai_request_limit_override === "number"
        ? row.ai_request_limit_override
        : null,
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
  const [projects, sources, events, members, profile, plan, features, usage] =
    await Promise.all([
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
        .select("*")
        .eq("id", access.user.id)
        .maybeSingle(),
      access.db
        .from("plans")
        .select("project_limit,member_limit,ai_request_limit")
        .eq("key", access.workspace.plan_key)
        .single(),
      access.db
        .from("workspace_features")
        .select("feature_key,enabled")
        .eq("workspace_id", id),
      access.db
        .from("usage_events")
        .select("units")
        .eq("workspace_id", id)
        .eq("feature_key", "ai_campaigns"),
    ]);
  const planData = checked(plan) as {
    project_limit: number;
    member_limit: number;
    ai_request_limit: number;
  };
  const featureRows = features.error
    ? []
    : (features.data as { feature_key: string; enabled: boolean }[]);
  const effectiveAiLimit =
    typeof access.workspace.ai_request_limit_override === "number"
      ? access.workspace.ai_request_limit_override
      : planData.ai_request_limit;
  const canReadUsage =
    (access.role === "owner" || access.role === "admin") && !usage.error;
  const aiUsed = canReadUsage
    ? ((usage.data || []) as { units: number }[]).reduce(
        (sum, row) => sum + Number(row.units || 0),
        0,
      )
    : null;
  const aiFeatureEnabled = featureRows.some(
    (f) => f.feature_key === "ai_campaigns" && f.enabled,
  );
  return {
    ...access,
    projects: checked(projects) as Project[],
    sources: checked(sources) as Source[],
    events: checked(events) as Event[],
    members: checked(members) as { user_id: string; role: string }[],
    features: featureRows,
    displayName: profile.data?.display_name || "Your account",
    username: (profile.data?.username as string | null | undefined) || null,
    avatarUrl: userAvatarUrl(
      profile.data?.avatar_path as string | null | undefined,
      process.env.SUPABASE_URL,
    ),
    aiQuota: {
      limit: effectiveAiLimit,
      used: aiUsed,
      remaining:
        aiUsed === null ? null : Math.max(0, effectiveAiLimit - aiUsed),
      featureEnabled: aiFeatureEnabled,
    },
    plan: {
      ...planData,
      ai_request_limit: effectiveAiLimit,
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
    access.db.rpc("workspace_campaign_response_counts", { p_workspace_id: id }),
  ]);
  return {
    campaigns: checked(campaigns) as Campaign[],
    taskRows: checked(tasks) as { id: string; campaign_id: string }[],
    responseCounts: submissions.error
      ? null
      : Object.fromEntries(
          (
            submissions.data as {
              campaign_id: string;
              response_count: number;
            }[]
          ).map((row) => [row.campaign_id, Number(row.response_count)]),
        ),
  };
});
export const workspaceCampaignDetail = cache(
  async (
    workspaceId: string,
    campaignId: string,
    options = responseQuery({}),
  ) => {
    if (!/^[0-9a-f-]{36}$/i.test(campaignId)) notFound();
    const access = await requireWorkspace(workspaceId);
    let responseRequest = access.db
      .from("campaign_submissions")
      .select("*", { count: "exact" })
      .eq("workspace_id", workspaceId)
      .eq("campaign_id", campaignId);
    if (options.status !== "all")
      responseRequest = responseRequest.eq("review_status", options.status);
    const [campaign, tasks, submissions, stats] = await Promise.all([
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
      responseRequest
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(
          (options.page - 1) * options.pageSize,
          options.page * options.pageSize - 1,
        ),
      access.db.rpc("campaign_response_stats", {
        p_workspace_id: workspaceId,
        p_campaign_id: campaignId,
      }),
    ]);
    if (campaign.error)
      throw new Error("Campaign data is unavailable. Please retry.");
    if (!campaign.data) notFound();
    if (
      options.page > 1 &&
      (submissions.error?.code === "PGRST103" ||
        (submissions.count !== null &&
          (options.page - 1) * options.pageSize >= submissions.count))
    )
      redirect(
        `/app/w/${workspaceId}/campaigns/${campaignId}?status=${options.status}&page=1`,
      );
    return {
      ...access,
      campaign: campaign.data as Campaign,
      responsePage: {
        ...options,
        total: submissions.count ?? submissions.data?.length ?? 0,
      },
      responseStats: stats.error
        ? null
        : (stats.data as {
            total: number;
            new: number;
            reviewed: number;
            needs_followup: number;
          }),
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

export type AccountWorkspaceSummary = Workspace & {
  role: string;
};

export type ConnectedIdentity = {
  id: string;
  provider: string;
  created_at?: string | null;
  last_sign_in_at?: string | null;
};

export type ParticipantInProgressItem = {
  campaign_id: string;
  campaign_title: string;
  workspace_name: string;
  workspace_slug: string;
  campaign_slug: string;
  revision: number;
  steps_addressed: number;
  total_steps: number;
  updated_at: string;
};

export type ParticipantCompletedItem = {
  submission_id: string;
  campaign_id: string;
  campaign_title: string;
  workspace_name: string;
  workspace_slug: string;
  campaign_slug: string | null;
  revision: number;
  review_status: "new" | "reviewed" | "needs_followup";
  completed_count: number;
  total_steps: number;
  has_bug_report: boolean;
  created_at: string;
};

export type ParticipantActivity = {
  available: boolean;
  stats: {
    completed_campaigns: number;
    in_progress_campaigns: number;
    total_submissions: number;
    bug_reports_submitted: number;
    proofs_submitted: number;
  };
  in_progress: ParticipantInProgressItem[];
  completed: ParticipantCompletedItem[];
};

export type AccountProfile = {
  userId: string;
  email: string;
  displayName: string;
  username: string;
  bio: string;
  language: ProfileLanguageCode;
  timezone: string;
  interests: ProfileInterestKey[];
  avatarUrl: string | null;
  profileVisibility: "private" | "public";
  memberSince: string;
  lastSignInAt: string | null;
  workspaces: AccountWorkspaceSummary[];
  identities: ConnectedIdentity[];
  hasPasswordAuth: boolean;
  migrationReady: boolean;
  participantActivity: ParticipantActivity;
  referralSummary: ReferralSummary;
};

export const accountProfile = cache(async (): Promise<AccountProfile> => {
  const { db, user } = await requireUser();
  const [profileRes, workspacesRes, membershipsRes, activityRes, referralRes] =
    await Promise.all([
      db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      db.from("workspaces").select("*").order("created_at"),
      db
        .from("workspace_memberships")
        .select("workspace_id,role")
        .eq("user_id", user.id),
      db.rpc("get_my_participant_activity"),
      db.rpc("get_my_referral_summary"),
    ]);

  const roleByWorkspace = new Map<string, string>(
    ((membershipsRes.data || []) as { workspace_id: string; role: string }[]).map(
      (m) => [m.workspace_id, m.role],
    ),
  );
  const workspaces = ((workspacesRes.data || []) as Workspace[])
    .map(workspaceIdentity)
    .map((ws) => ({
      ...ws,
      role: roleByWorkspace.get(ws.id) || "member",
    }));

  const row = (profileRes.data || {}) as Record<string, unknown>;
  const fallbackName =
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === "string" &&
      user.user_metadata.name.trim()) ||
    (user.email ? user.email.split("@")[0] : "Your account");

  const identities: ConnectedIdentity[] = Array.isArray(user.identities)
    ? user.identities.map((id) => ({
        id: id.identity_id || id.id,
        provider: id.provider,
        created_at: id.created_at ?? null,
        last_sign_in_at: id.last_sign_in_at ?? null,
      }))
    : [];

  const providers = Array.isArray(user.app_metadata?.providers)
    ? (user.app_metadata.providers as string[])
    : identities.map((i) => i.provider);

  return {
    userId: user.id,
    email: user.email || "",
    displayName:
      typeof row.display_name === "string" && row.display_name.trim()
        ? row.display_name
        : fallbackName,
    username: typeof row.username === "string" ? row.username : "",
    bio: typeof row.bio === "string" ? row.bio : "",
    language: PROFILE_LANGUAGE_CODES.includes(
      row.language as ProfileLanguageCode,
    )
      ? (row.language as ProfileLanguageCode)
      : "en",
    timezone:
      typeof row.timezone === "string" && row.timezone.trim()
        ? row.timezone
        : "UTC",
    interests: Array.isArray(row.interests)
      ? (row.interests as string[]).filter((tag): tag is ProfileInterestKey =>
          PROFILE_INTEREST_KEYS.includes(tag as ProfileInterestKey),
        )
      : [],
    avatarUrl: userAvatarUrl(
      typeof row.avatar_path === "string" ? row.avatar_path : null,
      process.env.SUPABASE_URL,
    ),
    profileVisibility: row.profile_visibility === "public" ? "public" : "private",
    memberSince:
      (typeof row.created_at === "string" && row.created_at) ||
      user.created_at ||
      new Date().toISOString(),
    lastSignInAt: user.last_sign_in_at ?? null,
    workspaces,
    identities,
    hasPasswordAuth: providers.includes("email") || identities.length === 0,
    migrationReady:
      !profileRes.data ||
      "username" in row ||
      "avatar_path" in row,
    participantActivity:
      !activityRes.error && activityRes.data
        ? {
            available: true,
            ...(activityRes.data as Omit<ParticipantActivity, "available">),
          }
        : {
            available: false,
            stats: {
              completed_campaigns: 0,
              in_progress_campaigns: 0,
              total_submissions: 0,
              bug_reports_submitted: 0,
              proofs_submitted: 0,
            },
            in_progress: [],
            completed: [],
          },
    referralSummary:
      !referralRes.error && referralRes.data
        ? {
            available: true,
            ...(referralRes.data as Omit<ReferralSummary, "available">),
          }
        : {
            available: false,
            referral_code: "",
            username: null,
            referral_workspace_id: null,
            clicks: 0,
            registered_count: 0,
            activated_count: 0,
            ai_units_earned: 0,
            invited_by_code: null,
            invited_status: null,
            rewards: [],
          },
  };
});

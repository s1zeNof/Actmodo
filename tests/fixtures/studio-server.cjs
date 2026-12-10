// Loopback-only synthetic backend for UI checks. RLS is tested separately in PGlite.
const http = require("node:http");
const userId = "10000000-0000-4000-8000-000000000001";
const workspaceId = "20000000-0000-4000-8000-000000000001";
const projectId = "30000000-0000-4000-8000-000000000001";
const campaignId = "40000000-0000-4000-8000-000000000001";
const workspace = {
  id: workspaceId,
  name: "Local studio fixture",
  slug: "studio-fixture",
  plan_key: "early_access",
  logo_path: null,
};
const project = {
  id: projectId,
  workspace_id: workspaceId,
  name: "Fixture project",
  slug: "fixture-project",
  description: "Synthetic browser test project",
  created_at: "2026-12-10T12:00:00Z",
};
let campaign = {
  id: campaignId,
  workspace_id: workspaceId,
  project_id: projectId,
  title: "Fixture campaign",
  slug: "fixture-campaign",
  goal: "Test the participant flow",
  summary: "Local-only synthetic campaign",
  status: "draft",
  draft_source: "template",
  published_slug: null,
  published_revision: 0,
  published_at: null,
  created_at: "2026-12-10T12:00:00Z",
  updated_at: "2026-12-10T12:00:00Z",
};
let tasks = [
  {
    id: "50000000-0000-4000-8000-000000000001",
    campaign_id: campaignId,
    position: 0,
    kind: "test",
    title: "Try the first step",
    instruction: "Record your observations",
    required: true,
  },
];
let published = null;
let submissions = [];
let fixtureRole = "owner";
let aiEnabled = false;
let fixtureAdmin = false;
let teammateApproved = true;
const adminEvents = [];
let providerCalls = 0;
const aiRequests = new Map();
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1:3111");
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const send = (value) => res.end(JSON.stringify(value));
    let raw = Buffer.alloc(0);
    for await (const chunk of req) raw = Buffer.concat([raw, chunk]);
    let body = {};
    try {
      body = JSON.parse(raw.toString() || "{}");
    } catch {
      /* Binary logo upload. */
    }
    if (url.pathname === "/__fixture/admin") {
      fixtureAdmin = url.searchParams.get("enabled") === "true";
      return send({ ok: true });
    }
    if (url.pathname === "/__fixture/enable-ai") {
      aiEnabled = true;
      return send({ ok: true });
    }
    if (url.pathname === "/__fixture/ai-calls")
      return send({ calls: providerCalls });
    if (url.pathname === "/__fixture/ai-output") {
      providerCalls++;
      return send({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  title: "Synthetic AI draft",
                  description:
                    "A structured draft generated only by the local fixture.",
                  tasks: [
                    {
                      kind: "learn",
                      title: "Read the project context",
                      instruction:
                        "Review the supplied synthetic project notes.",
                      required: true,
                    },
                    {
                      kind: "feedback",
                      title: "Share useful feedback",
                      instruction:
                        "Explain what worked and what could be clearer.",
                      required: true,
                    },
                  ],
                }),
              },
            ],
          },
        ],
      });
    }
    if (url.pathname === "/__fixture/role") {
      fixtureRole =
        url.searchParams.get("value") === "viewer" ? "viewer" : "owner";
      return send({ ok: true });
    }
    if (url.pathname === "/__fixture/seed-responses") {
      for (let i = 2; i <= 23; i++)
        submissions.push({
          id: `60000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
          workspace_id: workspaceId,
          campaign_id: campaignId,
          participant_name: `Synthetic participant ${i}`,
          participant_contact: "",
          completed_task_ids: [],
          feedback: "Synthetic pagination fixture",
          campaign_revision: 1,
          task_snapshot: tasks,
          task_responses: {},
          review_status: "new",
          created_at: `2026-12-10T12:00:${String(i).padStart(2, "0")}Z`,
        });
      return send({ ok: true });
    }
    if (url.pathname === "/__fixture/large-export") {
      const answers = Object.fromEntries(
        Array.from({ length: 12 }, (_, i) => [
          `synthetic-task-${i}`,
          "x".repeat(2000),
        ]),
      );
      for (let i = 100; i < 340; i++)
        submissions.push({
          id: `60000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
          workspace_id: workspaceId,
          campaign_id: campaignId,
          participant_name: "Synthetic export-size fixture",
          participant_contact: "",
          completed_task_ids: [],
          feedback: "Synthetic data only",
          campaign_revision: 1,
          task_snapshot: [],
          task_responses: answers,
          review_status: "new",
          created_at: "2026-12-10T12:01:00Z",
        });
      return send({ ok: true });
    }
    if (url.pathname === "/auth/v1/user")
      return send({
        id: userId,
        aud: "authenticated",
        role: "authenticated",
        email: "studio@example.invalid",
        email_confirmed_at: "2026-12-10T12:00:00Z",
        app_metadata: {},
        user_metadata: {},
        identities: [],
        created_at: "2026-12-10T12:00:00Z",
      });
    if (url.pathname.startsWith("/storage/v1/object/"))
      return send({ Key: "fixture", data: [] });
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const rpc = url.pathname.split("/").at(-1);
      if (rpc === "has_early_access") return send(true);
      if (rpc === "is_platform_admin") return send(fixtureAdmin);
      if (rpc.startsWith("admin_")) {
        if (!fixtureAdmin) {
          res.writeHead(403);
          return send({ message: "Access denied" });
        }
        if (rpc === "admin_overview")
          return send({
            users: 2,
            approved_users: teammateApproved ? 2 : 1,
            workspaces: 1,
            projects: 1,
            published_campaigns: campaign.status === "published" ? 1 : 0,
            responses: submissions.length,
            ai_units: providerCalls,
            failed_ai_requests: 0,
            plans: [
              {
                key: "early_access",
                project_limit: 3,
                member_limit: 5,
                ai_request_limit: 0,
              },
            ],
          });
        if (rpc === "admin_directory") {
          const values =
            body.p_section === "users"
              ? [
                  {
                    id: userId,
                    email: "studio@example.invalid",
                    confirmed: true,
                    approved: true,
                    platform_admin: true,
                  },
                  {
                    id: "10000000-0000-4000-8000-000000000002",
                    email: "teammate@example.invalid",
                    confirmed: true,
                    approved: teammateApproved,
                    platform_admin: false,
                  },
                ]
              : body.p_section === "workspaces"
                ? [
                    {
                      ...workspace,
                      members: 2,
                      projects: 1,
                      ai_enabled: aiEnabled,
                    },
                  ]
                : body.p_section === "campaigns"
                  ? [
                      {
                        ...campaign,
                        workspace_name: workspace.name,
                        responses: submissions.length,
                      },
                    ]
                  : adminEvents;
          return send({
            rows: values,
            total: values.length,
            page: 1,
            page_size: 20,
          });
        }
        if (rpc === "admin_set_access") teammateApproved = body.p_enabled;
        if (rpc === "admin_set_workspace") {
          workspace.plan_key = body.p_plan_key;
          aiEnabled = body.p_ai_enabled;
        }
        if (rpc === "admin_set_campaign") campaign.status = body.p_status;
        adminEvents.push({
          id: adminEvents.length + 1,
          actor_id: userId,
          action: rpc,
          target_id:
            body.p_user_id || body.p_workspace_id || body.p_campaign_id,
          details: { changed: true },
          created_at: "2026-12-11T12:00:00Z",
        });
        return send(null);
      }

      if (rpc === "begin_campaign_generation") {
        const existing = aiRequests.get(body.p_request_id);
        if (existing) return send({ started: false, ...existing });
        if (!aiEnabled) {
          res.writeHead(400);
          return send({ message: "AI generation is not enabled" });
        }
        aiRequests.set(body.p_request_id, { status: "reserved" });
        return send({ started: true, status: "reserved" });
      }
      if (rpc === "complete_campaign_generation") {
        campaign = {
          ...campaign,
          title: body.p_title,
          slug: body.p_slug,
          goal: body.p_goal,
          summary: body.p_summary,
          draft_source: "ai",
          status: "draft",
        };
        tasks = body.p_tasks.map((task, index) => ({
          ...task,
          id: `50000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
          campaign_id: campaignId,
          position: index,
        }));
        aiRequests.set(body.p_request_id, {
          status: "completed",
          campaign_id: campaignId,
        });
        return send(campaignId);
      }
      if (rpc === "fail_campaign_generation") {
        aiRequests.set(body.p_request_id, { status: "failed" });
        return send(null);
      }
      if (rpc === "update_campaign") {
        campaign = {
          ...campaign,
          title: body.p_title,
          slug: body.p_slug,
          goal: body.p_goal,
          summary: body.p_summary,
        };
        tasks = body.p_tasks.map((t, i) => ({
          ...t,
          id: `50000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
          campaign_id: campaignId,
          position: i,
        }));
        return send(null);
      }
      if (rpc === "set_campaign_status") {
        campaign.status = body.p_status;
        if (body.p_status === "published") {
          campaign.published_slug = campaign.slug;
          campaign.published_revision++;
          published = {
            workspace_name: workspace.name,
            workspace_slug: workspace.slug,
            project_name: project.name,
            campaign: { ...campaign, revision: campaign.published_revision },
            tasks: JSON.parse(JSON.stringify(tasks)),
          };
        }
        return send(null);
      }
      if (rpc === "get_published_campaign")
        return send(campaign.status === "published" ? published : null);
      if (rpc === "set_workspace_logo") {
        workspace.logo_path = body.p_path;
        return send(null);
      }
      if (rpc === "create_campaign") return send(campaignId);
      if (rpc === "submit_campaign_entry") {
        if (
          body.p_expected_revision !== campaign.published_revision ||
          !body.p_consent
        ) {
          res.writeHead(400);
          return send({ message: "Campaign version changed" });
        }
        const id = "60000000-0000-4000-8000-000000000001";
        submissions.push({
          id,
          workspace_id: workspaceId,
          campaign_id: campaignId,
          participant_name: body.p_participant_name,
          participant_contact: body.p_participant_contact,
          completed_task_ids: body.p_completed_task_ids,
          feedback: body.p_feedback,
          campaign_revision: body.p_expected_revision,
          task_snapshot: published.tasks,
          task_responses: body.p_task_responses,
          review_status: "new",
          created_at: "2026-12-10T12:00:01Z",
        });
        return send(id);
      }
      if (rpc === "review_campaign_submission") {
        const item = submissions.find((s) => s.id === body.p_submission_id);
        if (item) item.review_status = body.p_status;
        return send(null);
      }
      if (rpc === "campaign_response_stats")
        return send({
          total: submissions.length,
          new: submissions.filter((s) => s.review_status === "new").length,
          reviewed: submissions.filter((s) => s.review_status === "reviewed")
            .length,
          needs_followup: submissions.filter(
            (s) => s.review_status === "needs_followup",
          ).length,
        });
      if (rpc === "workspace_campaign_response_counts")
        return send([
          { campaign_id: campaignId, response_count: submissions.length },
        ]);
      res.writeHead(400);
      return send({ message: `Unsupported fixture RPC ${rpc}` });
    }
    const rows = {
      workspaces: [workspace],
      workspace_memberships: [
        { workspace_id: workspaceId, user_id: userId, role: fixtureRole },
      ],
      projects: [project],
      knowledge_sources: [],
      audit_events: [],
      profiles: [{ display_name: "Local tester" }],
      plans: [
        {
          project_limit: 3,
          member_limit: 5,
          ai_request_limit: aiEnabled ? 2 : 0,
        },
      ],
      campaigns: [campaign],
      campaign_tasks: tasks,
      campaign_submissions: submissions,
      workspace_features: aiEnabled
        ? [{ feature_key: "ai_campaigns", enabled: true }]
        : [],
      workspace_invitations: [],
    };
    const table = url.pathname.replace("/rest/v1/", "");
    if (rows[table]) {
      let result = rows[table];
      const status = url.searchParams.get("review_status");
      if (status)
        result = result.filter(
          (row) => row.review_status === status.replace("eq.", ""),
        );
      const offset = Number(url.searchParams.get("offset") || 0),
        limit = Number(url.searchParams.get("limit") || result.length || 1);
      const total = result.length;
      result = result.slice(offset, offset + limit);
      if (req.headers.prefer?.includes("count=exact"))
        res.setHeader(
          "Content-Range",
          `${offset}-${Math.max(offset, offset + result.length - 1)}/${total}`,
        );
      return send(
        req.headers.accept?.includes("vnd.pgrst.object")
          ? result[0] || null
          : result,
      );
    }
    res.writeHead(404);
    send({ message: "Unknown local fixture route" });
  })
  .listen(3111, "127.0.0.1", () =>
    console.log(
      "Synthetic studio fixture on loopback:3111; no real users or external data.",
    ),
  );

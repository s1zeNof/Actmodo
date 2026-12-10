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
            campaign: { ...campaign },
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
      if (rpc === "submit_campaign_entry")
        return send("60000000-0000-4000-8000-000000000001");
      res.writeHead(400);
      return send({ message: `Unsupported fixture RPC ${rpc}` });
    }
    const rows = {
      workspaces: [workspace],
      workspace_memberships: [
        { workspace_id: workspaceId, user_id: userId, role: "owner" },
      ],
      projects: [project],
      knowledge_sources: [],
      audit_events: [],
      profiles: [{ display_name: "Local tester" }],
      plans: [{ project_limit: 3, member_limit: 5, ai_request_limit: 0 }],
      campaigns: [campaign],
      campaign_tasks: tasks,
      campaign_submissions: [],
      workspace_features: [],
      workspace_invitations: [],
    };
    const table = url.pathname.replace("/rest/v1/", "");
    if (rows[table])
      return send(
        req.headers.accept?.includes("vnd.pgrst.object")
          ? rows[table][0] || null
          : rows[table],
      );
    res.writeHead(404);
    send({ message: "Unknown local fixture route" });
  })
  .listen(3111, "127.0.0.1", () =>
    console.log(
      "Synthetic studio fixture on loopback:3111; no real users or external data.",
    ),
  );

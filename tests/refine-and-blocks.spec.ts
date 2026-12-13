import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { campaignTaskSchema } from "../lib/application/validation";
import { insightsCsv, insightsQuery, type CampaignInsights } from "../lib/application/audience";

test("validation accepts proof and bug_report blocks and insightsCsv exports blocks safely", () => {
  expect(
    campaignTaskSchema.safeParse({
      kind: "proof",
      title: "Submit testnet transaction",
      instruction: "Paste your explorer link",
      required: true,
      config: { proofKind: "tx_hash", proofPlaceholder: "0x..." },
    }).success,
  ).toBe(true);

  expect(
    campaignTaskSchema.safeParse({
      kind: "bug_report",
      title: "Report any issue",
      instruction: "Share reproduction steps if something failed",
      required: false,
    }).success,
  ).toBe(true);

  expect(insightsQuery({ section: "blocks" }).section).toBe("blocks");

  const sample: CampaignInsights = {
    summary: { responses: 2, new_responses: 2, reviewed: 0, followup: 0 },
    campaign_count: 1,
    campaigns: [],
    daily: [],
    tasks: [],
    blocks: [
      {
        campaign_id: "c1",
        campaign_title: "=HYPERLINK(\"bad\")",
        campaign_revision: 1,
        task_id: "t1",
        kind: "quiz",
        title: "Security quiz",
        total_submissions: 2,
        done_count: 2,
        stuck_count: 0,
        quiz_attempts: 2,
        quiz_correct: 1,
        quiz_accuracy_pct: 50,
        poll_votes: 0,
        option_counts: { "Never share seed": 1, "Share seed": 1 },
        rating_count: 0,
        rating_avg: null,
        rating_scale: 5,
        rating_distribution: {},
        proof_count: 0,
        bug_count: 0,
        severity_counts: {},
      },
    ],
  };
  const csv = insightsCsv(sample, "blocks");
  expect(csv).toContain("\"'=HYPERLINK(\"\"bad\"\")\"");
  expect(csv).toContain("50% (1/2 correct)");
});

test("Migration 20 enforces AI refinement reservations/refunds and aggregates block-level insights", async () => {
  test.setTimeout(60000);
  const db = new PGlite();
  const userA = "10000000-0000-0000-0000-000000000001";
  const userB = "10000000-0000-0000-0000-000000000002";

  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; grant usage on schema auth to authenticated;
      create table auth.users(
        id uuid primary key, email text, email_confirmed_at timestamptz,
        last_sign_in_at timestamptz, created_at timestamptz not null default now()
      );
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      insert into auth.users(id, email, email_confirmed_at)
      values('${userA}','a@example.invalid',now()),('${userB}','b@example.invalid',now());
      create schema storage; grant usage on schema storage to authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select,insert,delete on storage.objects to authenticated;
    `);

    const migrations = [
      "202612090001_foundation.sql",
      "202612090002_campaigns.sql",
      "202612100001_campaign_studio.sql",
      "202612100002_workspace_logos.sql",
      "202612110001_empty_draft_snapshots.sql",
      "202612110002_mvp_participation.sql",
      "202612110003_ai_draft_requests.sql",
      "202612110004_platform_admin.sql",
      "202612110005_audience_insights.sql",
      "202612110006_campaign_operations.sql",
      "202612120001_admin_control_plane.sql",
      "202612120002_admin_account_controls.sql",
      "202612120003_insights_analytics.sql",
      "202612120004_task_outcomes.sql",
      "202612120005_campaign_themes.sql",
      "202612130001_interactive_blocks.sql",
      "202612130002_account_profile.sql",
      "202612130003_profile_languages.sql",
      "202612130004_account_privacy.sql",
      "202612130005_refine_and_evidence.sql",
    ];
    for (const file of migrations) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
    await db.exec(
      "insert into private.early_access(email) values('a@example.invalid'),('b@example.invalid')",
    );

    const asUser = async (id: string) => {
      await db.exec("reset role; set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    };

    await asUser(userA);
    const wsRes = await db.query<{ create_workspace: string }>(
      "select public.create_workspace('Alpha Labs', 'alpha-labs', 'Starter', 'Alice')",
    );
    const wid = wsRes.rows[0].create_workspace;
    const projRes = await db.query<{ create_project: string }>(
      "select public.create_project($1, 'Core App', 'core-app', 'Testnet')",
      [wid],
    );
    const pid = projRes.rows[0].create_project;

    // Enable AI feature + allowance on workspace (as superuser)
    await db.exec("reset role");
    await db.query(
      "insert into public.workspace_features(workspace_id, feature_key, enabled) values($1, 'ai_campaigns', true) on conflict (workspace_id, feature_key) do update set enabled = true",
      [wid],
    );
    await db.query(
      "update public.workspaces set ai_request_limit_override = 3 where id = $1",
      [wid],
    );

    // Create campaign with all 5 interactive block kinds
    await asUser(userA);
    const campRes = await db.query<{ create_campaign: string }>(
      "select public.create_campaign($1, $2, 'Full Interactive Test', 'full-test', 'Test all blocks', 'Short intro', 'manual', $3::jsonb)",
      [
        wid,
        pid,
        JSON.stringify([
          {
            kind: "quiz",
            title: "Quiz step",
            instruction: "Pick right option",
            required: true,
            config: { options: ["Right", "Wrong"], correctOptionIndex: 0 },
          },
          {
            kind: "poll",
            title: "Poll step",
            instruction: "Vote",
            required: true,
            config: { options: ["DEX", "Bridge"] },
          },
          {
            kind: "rating",
            title: "Rating step",
            instruction: "Rate UX",
            required: true,
            config: { scale: 5, lowLabel: "Poor", highLabel: "Great" },
          },
          {
            kind: "proof",
            title: "Proof step",
            instruction: "Share link",
            required: true,
            config: { proofKind: "url" },
          },
          {
            kind: "bug_report",
            title: "Bug step",
            instruction: "Report bugs",
            required: true,
          },
        ]),
      ],
    );
    const cid = campRes.rows[0].create_campaign;
    await db.query("select public.set_campaign_status($1, $2, 'published')", [wid, cid]);

    // Test Refine with AI reservation + refund on failure + completion on success
    const reqFail = "50000000-0000-0000-0000-000000000001";
    const startFail = await db.query<{ begin_campaign_refinement: { started: boolean } }>(
      "select public.begin_campaign_refinement($1, $2, $3)",
      [wid, cid, reqFail],
    );
    expect(startFail.rows[0].begin_campaign_refinement.started).toBe(true);
    await db.query("select public.fail_campaign_generation($1)", [reqFail]);
    const usageAfterRefund = await db.query<{ cnt: string }>(
      "select count(*)::text as cnt from public.usage_events where workspace_id = $1",
      [wid],
    );
    expect(Number(usageAfterRefund.rows[0].cnt)).toBe(0);

    const reqOk = "50000000-0000-0000-0000-000000000002";
    const startOk = await db.query<{ begin_campaign_refinement: { started: boolean } }>(
      "select public.begin_campaign_refinement($1, $2, $3)",
      [wid, cid, reqOk],
    );
    expect(startOk.rows[0].begin_campaign_refinement.started).toBe(true);
    await db.query("select public.complete_campaign_refinement($1)", [reqOk]);
    const usageAfterOk = await db.query<{ cnt: string }>(
      "select count(*)::text as cnt from public.usage_events where workspace_id = $1",
      [wid],
    );
    expect(Number(usageAfterOk.rows[0].cnt)).toBe(1);

    // Fetch published task IDs as anon & submit 2 responses
    await db.exec("reset role; set role anon");
    const pub = await db.query<{
      get_published_campaign: {
        campaign: { revision: number };
        tasks: { id: string; kind: string }[];
      };
    }>("select public.get_published_campaign('alpha-labs', 'full-test')");
    const tasks = pub.rows[0].get_published_campaign.tasks;
    const rev = pub.rows[0].get_published_campaign.campaign.revision;
    const byKind = Object.fromEntries(tasks.map((t) => [t.kind, t.id]));

    await db.query(
      "select public.submit_campaign_entry('alpha-labs','full-test','Tester 1','t1@example.com',$1::uuid[],'Solid flow',$2,$3,$4::jsonb,true,$5::jsonb)",
      [
        tasks.map((t) => t.id),
        rev,
        "60000000-0000-0000-0000-000000000001",
        JSON.stringify({
          [byKind.quiz]: "Quiz: Right (Correct)",
          [byKind.poll]: "Poll: DEX",
          [byKind.rating]: "Rating: 5/5",
          [byKind.proof]: "Proof [url]: https://explorer.example.com/tx/1",
          [byKind.bug_report]: "Bug report [high]: Swap button froze",
        }),
        JSON.stringify(Object.fromEntries(tasks.map((t) => [t.id, "done"]))),
      ],
    );
    await db.query(
      "select public.submit_campaign_entry('alpha-labs','full-test','Tester 2','t2@example.com',$1::uuid[],'Found critical bug',$2,$3,$4::jsonb,true,$5::jsonb)",
      [
        tasks.map((t) => t.id),
        rev,
        "60000000-0000-0000-0000-000000000002",
        JSON.stringify({
          [byKind.quiz]: "Quiz: Wrong (Incorrect)",
          [byKind.poll]: "Poll: Bridge",
          [byKind.rating]: "Rating: 3/5",
          [byKind.proof]: "Proof [url]: https://explorer.example.com/tx/2",
          [byKind.bug_report]: "Bug report [critical]: Crash on mobile",
        }),
        JSON.stringify(Object.fromEntries(tasks.map((t) => [t.id, "done"]))),
      ],
    );

    // Check Block-level Insights as User A
    await asUser(userA);
    const ins = await db.query<{
      workspace_block_insights: { blocks: Record<string, unknown>[] };
    }>("select public.workspace_block_insights($1, 30, $2, null, null)", [wid, cid]);
    const blocks = ins.rows[0].workspace_block_insights.blocks;
    expect(blocks).toHaveLength(5);
    const findBlock = (kind: string) => blocks.find((b) => b.kind === kind)!;
    expect(findBlock("quiz")).toMatchObject({
      quiz_attempts: 2,
      quiz_correct: 1,
      quiz_accuracy_pct: 50,
    });
    expect(findBlock("poll")).toMatchObject({
      poll_votes: 2,
      option_counts: { DEX: 1, Bridge: 1 },
    });
    expect(findBlock("rating")).toMatchObject({
      rating_count: 2,
      rating_avg: 4,
      rating_scale: 5,
    });
    expect(findBlock("proof")).toMatchObject({ proof_count: 2 });
    expect(findBlock("bug_report")).toMatchObject({
      bug_count: 2,
      severity_counts: { high: 1, critical: 1 },
    });

    // Cross-tenant isolation: User B cannot call workspace_block_insights or begin_campaign_refinement
    await asUser(userB);
    await expect(
      db.query("select public.workspace_block_insights($1, 30, null, null, null)", [wid]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query("select public.begin_campaign_refinement($1, $2, $3)", [
        wid,
        cid,
        "50000000-0000-0000-0000-000000000099",
      ]),
    ).rejects.toThrow(/Access denied/);

    // Readiness reports schema_version 20
    const readiness = await db.query<{ mvp_readiness: Record<string, unknown> }>(
      "select public.mvp_readiness()",
    );
    expect(readiness.rows[0].mvp_readiness).toMatchObject({
      schema_version: 20,
      ai_refinement: true,
      block_insights: true,
      rls_enabled: true,
    });
  } finally {
    await db.close();
  }
});

import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

test("Campaigns migration enforces tenant isolation, publishing gates, anon submission boundaries, and atomic AI budgets", async () => {
  test.setTimeout(60000);
  const db = new PGlite();
  const a = "10000000-0000-0000-0000-000000000001";
  const b = "10000000-0000-0000-0000-000000000002";
  const v = "10000000-0000-0000-0000-000000000003";

  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,last_sign_in_at timestamptz,created_at timestamptz not null default now());
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      insert into auth.users values('${a}','a@example.invalid',now()),('${b}','b@example.invalid',now()),('${v}','v@example.invalid',now());`);
    await db.exec(
      readFileSync("supabase/migrations/202612090001_foundation.sql", "utf8"),
    );
    await db.exec(
      readFileSync("supabase/migrations/202612090002_campaigns.sql", "utf8"),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/202612100001_campaign_studio.sql",
        "utf8",
      ),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/202612110001_empty_draft_snapshots.sql",
        "utf8",
      ),
    );
    // Minimal Supabase Storage schema: real policies/RPCs run against PostgreSQL below.
    await db.exec(`create schema storage; grant usage on schema storage to authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select,insert,delete on storage.objects to authenticated;`);
    await db.exec(
      readFileSync(
        "supabase/migrations/202612100002_workspace_logos.sql",
        "utf8",
      ),
    );
    await db.exec(
      "insert into private.early_access(email) values('a@example.invalid'),('b@example.invalid'),('v@example.invalid')",
    );

    async function asUser(id: string) {
      await db.exec("reset role; set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ]);
    }
    async function rpc<T>(sql: string, params: unknown[] = []) {
      return (await db.query<T>(sql, params)).rows;
    }

    await asUser(a);
    const aw = (
      await rpc<{ id: string }>(
        "select public.create_workspace('Alpha','alpha','Alpha project','A') as id",
      )
    )[0].id;
    const ap = (
      await rpc<{ id: string }>(
        "select id from public.projects where workspace_id=$1",
        [aw],
      )
    )[0].id;

    const logoPath = `${aw}/20000000-0000-4000-8000-000000000001.webp`;
    await db.query(
      "insert into storage.objects(bucket_id,name) values('workspace-logos',$1)",
      [logoPath],
    );
    await db.query("select public.set_workspace_logo($1,$2)", [aw, logoPath]);
    expect(
      (
        await rpc<{ logo_path: string }>(
          "select logo_path from public.workspaces where id=$1",
          [aw],
        )
      )[0].logo_path,
    ).toBe(logoPath);
    await expect(
      db.query("select public.set_workspace_logo($1,$2)", [
        aw,
        `${aw}/20000000-0000-4000-8000-000000000002.webp`,
      ]),
    ).rejects.toThrow(/Invalid workspace logo/);
    await asUser(b);
    await expect(
      db.query(
        "insert into storage.objects(bucket_id,name) values('workspace-logos',$1)",
        [`${aw}/20000000-0000-4000-8000-000000000003.webp`],
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.query("select public.set_workspace_logo($1,$2)", [aw, logoPath]),
    ).rejects.toThrow(/Access denied/);
    await asUser(a);
    await expect(
      db.query("select public.set_workspace_logo($1,$2)", [
        aw,
        "https://external.invalid/image.svg",
      ]),
    ).rejects.toThrow(/Invalid workspace logo/);
    await db.query("select public.set_workspace_logo($1,null)", [aw]);

    // Empty-task campaign cannot be published
    const cid = (
      await rpc<{ id: string }>(
        "select public.create_campaign($1,$2,'Testnet Sprint','testnet-sprint','Validate onboarding','Summary','manual','[]'::jsonb) as id",
        [aw, ap],
      )
    )[0].id;

    await expect(
      db.query("select public.set_campaign_status($1,$2,'published')", [
        aw,
        cid,
      ]),
    ).rejects.toThrow(/at least one task/);

    // AI draft source is blocked directly in DB
    await expect(
      db.query(
        "select public.create_campaign($1,$2,'AI Attempt','ai-attempt','','','ai','[]'::jsonb)",
        [aw, ap],
      ),
    ).rejects.toThrow(/AI draft provider is not enabled/);

    // Atomic AI budget rejects on early_access (limit 0)
    const allowedZero = (
      await rpc<{ ok: boolean }>(
        "select public.reserve_ai_budget($1,'ai_campaigns',1) as ok",
        [aw],
      )
    )[0].ok;
    expect(allowedZero).toBe(false);
    expect(
      (
        await rpc("select * from public.usage_events where workspace_id=$1", [
          aw,
        ])
      ).length,
    ).toBe(0);

    // Update campaign with 2 tasks (1 required, 1 optional) and publish
    await db.query(
      "select public.update_campaign($1,$2,'Testnet Sprint','testnet-sprint','Validate onboarding','Updated summary',$3::jsonb)",
      [
        aw,
        cid,
        JSON.stringify([
          {
            kind: "test",
            title: "Try onboarding",
            instruction: "Walk through step 1",
            required: true,
          },
          {
            kind: "feedback",
            title: "Extra note",
            instruction: "Optional feedback",
            required: false,
          },
        ]),
      ],
    );

    // Draft is invisible to anon get_published_campaign
    await db.exec("reset role; set role anon");
    const draftView = (
      await rpc<{ data: unknown }>(
        "select public.get_published_campaign('alpha','testnet-sprint') as data",
      )
    )[0].data;
    expect(draftView).toBeNull();

    await expect(
      db.query(
        "select public.submit_campaign_entry('alpha','testnet-sprint','Alex','@alex','{}'::uuid[],'Nice draft')",
      ),
    ).rejects.toThrow(/not available/);

    // Direct anon table reads remain denied
    await expect(db.exec("select * from public.campaigns")).rejects.toThrow();
    await expect(
      db.exec("select * from public.campaign_submissions"),
    ).rejects.toThrow();

    // Publish as owner
    await asUser(a);
    await db.query("select public.set_campaign_status($1,$2,'published')", [
      aw,
      cid,
    ]);

    // Cross-tenant isolation checks for User B
    await asUser(b);
    expect((await rpc("select * from public.campaigns")).length).toBe(0);
    await expect(
      db.query("select public.set_campaign_status($1,$2,'archived')", [
        aw,
        cid,
      ]),
    ).rejects.toThrow(/Access denied/);

    const bw = (
      await rpc<{ id: string }>(
        "select public.create_workspace('Beta','beta','Beta project','B') as id",
      )
    )[0].id;
    await expect(
      db.query(
        "select public.create_campaign($1,$2,'Cross','cross','','','manual','[]'::jsonb)",
        [bw, ap],
      ),
    ).rejects.toThrow();

    // Viewer cannot mutate campaigns or reserve AI budget
    await db.exec("reset role");
    await db.query(
      "insert into public.workspace_memberships(workspace_id,user_id,role) values($1,$2,'viewer')",
      [aw, v],
    );
    await asUser(v);
    expect((await rpc("select * from public.campaigns")).length).toBe(1);
    await expect(
      db.query("select public.set_campaign_status($1,$2,'draft')", [aw, cid]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query("select public.reserve_ai_budget($1,'ai_campaigns',1)", [aw]),
    ).rejects.toThrow(/Access denied/);

    await expect(
      db.query("select public.set_workspace_logo($1,null)", [aw]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query(
        "insert into storage.objects(bucket_id,name) values('workspace-logos',$1)",
        [`${aw}/20000000-0000-4000-8000-000000000004.webp`],
      ),
    ).rejects.toThrow(/row-level security/);
    // Public anon reads published campaign and submits entry
    await db.exec("reset role; set role anon");
    const pub = (
      await rpc<{
        data: {
          campaign: { id: string; title: string };
          tasks: { id: string; required: boolean }[];
        };
      }>(
        "select public.get_published_campaign('alpha','testnet-sprint') as data",
      )
    )[0].data;
    expect(pub.campaign.title).toBe("Testnet Sprint");
    expect(pub.tasks.length).toBe(2);

    const requiredTaskId = pub.tasks.find((t) => t.required)!.id;

    // Missing required task fails
    await expect(
      db.query(
        "select public.submit_campaign_entry('alpha','testnet-sprint','Alex','@alex','{}'::uuid[],'Skipped step')",
      ),
    ).rejects.toThrow(/required tasks/);

    // Completing required task succeeds (even if an unknown UUID is also passed, only valid campaign task IDs are stored)
    const bogusId = "99999999-9999-4999-8999-999999999999";
    await db.query(
      "select public.submit_campaign_entry('alpha','testnet-sprint','Alex','@alex',$1::uuid[],'Smooth flow overall')",
      [[requiredTaskId, bogusId]],
    );

    await asUser(a);
    const subs = await rpc<{
      participant_name: string;
      completed_task_ids: string[];
      feedback: string;
    }>(
      "select participant_name, completed_task_ids, feedback from public.campaign_submissions where campaign_id=$1",
      [cid],
    );
    expect(subs.length).toBe(1);
    expect(subs[0].participant_name).toBe("Alex");
    expect(subs[0].completed_task_ids).toEqual([requiredTaskId]);
    expect(subs[0].feedback).toBe("Smooth flow overall");

    // Saving a new draft must not change the published copy or invalidate the old task IDs.
    await db.query(
      "select public.update_campaign($1,$2,'Changed title','changed-handle','New goal','New summary',$3::jsonb)",
      [
        aw,
        cid,
        JSON.stringify([
          {
            kind: "feedback",
            title: "A new step",
            instruction: "New instruction",
            required: true,
          },
        ]),
      ],
    );
    await db.exec("reset role; set role anon");
    const unchanged = (
      await rpc<{
        data: { campaign: { title: string }; tasks: { id: string }[] };
      }>(
        "select public.get_published_campaign('alpha','testnet-sprint') as data",
      )
    )[0].data;
    expect(unchanged.campaign.title).toBe("Testnet Sprint");
    expect(unchanged.tasks[0].id).toBe(pub.tasks[0].id);
    await db.query(
      "select public.submit_campaign_entry('alpha','testnet-sprint','Tester','',$1::uuid[],'Old published version still works')",
      [[requiredTaskId]],
    );
    await asUser(a);
    await db.query("select public.set_campaign_status($1,$2,'published')", [
      aw,
      cid,
    ]);
    const revised = (
      await rpc<{
        data: {
          campaign: { title: string; revision: number };
          tasks: { id: string }[];
        };
      }>(
        "select public.get_published_campaign('alpha','changed-handle') as data",
      )
    )[0].data;
    expect(revised.campaign.title).toBe("Changed title");
    expect(revised.campaign.revision).toBe(2);
    const saved = (
      await rpc<{
        id: string;
        task_snapshot: unknown[];
        campaign_revision: number;
      }>(
        "select id,task_snapshot,campaign_revision from public.campaign_submissions where campaign_id=$1 order by created_at",
        [cid],
      )
    )[0];
    expect(saved.task_snapshot).toHaveLength(2);
    expect(saved.campaign_revision).toBe(1);
    await db.query(
      "select public.review_campaign_submission($1,$2,'reviewed')",
      [aw, saved.id],
    );
    await asUser(v);
    await expect(
      db.query("select public.review_campaign_submission($1,$2,'reviewed')", [
        aw,
        saved.id,
      ]),
    ).rejects.toThrow(/Access denied/);
    await asUser(b);
    await expect(
      db.query("select public.review_campaign_submission($1,$2,'reviewed')", [
        aw,
        saved.id,
      ]),
    ).rejects.toThrow(/Access denied/);
    await asUser(a);

    // An empty working draft does not remove the existing public snapshot; publishing it is rejected.
    await db.query(
      "select public.update_campaign($1,$2,'Empty draft','empty-draft','','','[]'::jsonb)",
      [aw, cid],
    );
    expect(
      (
        await rpc<{ data: unknown }>(
          "select public.get_published_campaign('alpha','changed-handle') as data",
        )
      )[0].data,
    ).not.toBeNull();
    await expect(
      db.query("select public.set_campaign_status($1,$2,'published')", [
        aw,
        cid,
      ]),
    ).rejects.toThrow(/at least one task/);
    await db.exec("reset role; set role anon");
    await expect(
      db.query("select public.get_campaign_draft_snapshot($1)", [cid]),
    ).rejects.toThrow(/permission denied/);
    await asUser(a);

    // Atomic AI budget ledger allows exact quota when a plan grants units
    await db.exec("reset role");
    await db.exec(
      "insert into public.plans values('pilot', 3, 5, 2); update public.workspaces set plan_key='pilot' where slug='alpha';",
    );
    await asUser(a);
    expect(
      (
        await rpc<{ ok: boolean }>(
          "select public.reserve_ai_budget($1,'ai_campaigns',1) as ok",
          [aw],
        )
      )[0].ok,
    ).toBe(true);
    expect(
      (
        await rpc<{ ok: boolean }>(
          "select public.reserve_ai_budget($1,'ai_campaigns',1) as ok",
          [aw],
        )
      )[0].ok,
    ).toBe(true);
    expect(
      (
        await rpc<{ ok: boolean }>(
          "select public.reserve_ai_budget($1,'ai_campaigns',1) as ok",
          [aw],
        )
      )[0].ok,
    ).toBe(false);
    // Upgrade an existing populated project: release migration preserves prior submissions.
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612110002_mvp_participation.sql",
        "utf8",
      ),
    );
    await asUser(a);
    const revision = revised.campaign.revision;
    const taskId = revised.tasks[0].id;
    const requestId = "70000000-0000-4000-8000-000000000001";
    async function submit(
      request = requestId,
      rev = revision,
      consent = true,
      answers: Record<string, unknown> = {
        [taskId]: "Completed the local test",
      },
    ) {
      return db.query<{ id: string }>(
        "select public.submit_campaign_entry('alpha','changed-handle','Tester','','" +
          "{}" +
          "'::uuid[],'Useful feedback',$1,$2,$3::jsonb,$4) as id",
        [rev, request, JSON.stringify(answers), consent],
      );
    }
    // Required completion is enforced in the database, not just the browser.
    await expect(submit()).rejects.toThrow(/required tasks/);
    const sql =
      "select public.submit_campaign_entry('alpha','changed-handle','Tester','',$1::uuid[],'Useful feedback',$2,$3,$4::jsonb,$5) as id";
    const args = [
      [taskId],
      revision,
      requestId,
      JSON.stringify({ [taskId]: "Completed the local test" }),
      true,
    ];
    const firstResult = await db.query<{ id: string }>(sql, args);
    const repeated = await db.query<{ id: string }>(sql, args);
    expect(firstResult.rows[0].id).toBe(repeated.rows[0].id);
    await expect(
      db.query(sql, [
        [taskId],
        revision,
        requestId,
        JSON.stringify({ [taskId]: "Changed retry payload" }),
        true,
      ]),
    ).rejects.toThrow(/already submitted/);
    await expect(
      db.query(sql, [
        [taskId],
        revision - 1,
        "70000000-0000-4000-8000-000000000002",
        "{}",
        true,
      ]),
    ).rejects.toThrow(/version changed/);
    await expect(
      db.query(sql, [
        [taskId],
        revision,
        "70000000-0000-4000-8000-000000000002",
        "{}",
        false,
      ]),
    ).rejects.toThrow(/consent/);
    await expect(
      db.query(sql, [
        [taskId],
        revision,
        "70000000-0000-4000-8000-000000000002",
        '{"unknown":"data"}',
        true,
      ]),
    ).rejects.toThrow(/Invalid campaign task/);
    const stored = (
      await db.query<{
        task_responses: Record<string, string>;
        consent_at: string;
      }>(
        "select task_responses,consent_at from public.campaign_submissions where id=$1",
        [firstResult.rows[0].id],
      )
    ).rows[0];
    expect(stored.task_responses[taskId]).toBe("Completed the local test");
    expect(stored.consent_at).toBeTruthy();
    const stats = (
      await db.query<{ stats: { total: number } }>(
        "select public.campaign_response_stats($1,$2) as stats",
        [aw, cid],
      )
    ).rows[0].stats;
    expect(stats.total).toBe(3);
    await asUser(b);
    await expect(
      db.query("select public.campaign_response_stats($1,$2)", [aw, cid]),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role; set role anon");
    await expect(
      db.query("select public.campaign_response_stats($1,$2)", [aw, cid]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query(
        "select public.submit_campaign_entry('alpha','changed-handle','','','{}'::uuid[],'Old signature')",
      ),
    ).rejects.toThrow(/does not exist/);
    const readiness = (
      await db.query<{
        data: {
          schema_version: number;
          rls_enabled: boolean;
          logo_bucket: boolean;
        };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(readiness.schema_version).toBe(6);
    expect(readiness.rls_enabled).toBe(true);
    expect(readiness.logo_bucket).toBe(true);
    // Anonymous callers have the same idempotency and rate boundaries as authenticated callers.
    expect((await db.query<{ id: string }>(sql, args)).rows[0].id).toBe(
      firstResult.rows[0].id,
    );
    for (let i = 4; i <= 20; i++)
      await db.query(sql, [
        [taskId],
        revision,
        `70000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        "{}",
        true,
      ]);
    await expect(
      db.query(sql, [
        [taskId],
        revision,
        "70000000-0000-4000-8000-000000000099",
        "{}",
        true,
      ]),
    ).rejects.toThrow(/too many responses/);
    // Aggregates remain exact beyond PostgREST's usual row-return cap.
    await db.exec("reset role");
    await db.query(
      "insert into public.campaign_submissions(campaign_id,workspace_id,feedback) select $1,$2,'Synthetic aggregate fixture' from generate_series(1,1005)",
      [cid, aw],
    );
    await asUser(a);
    const aggregate = (
      await db.query<{ response_count: number }>(
        "select response_count from public.workspace_campaign_response_counts($1)",
        [aw],
      )
    ).rows[0];
    expect(Number(aggregate.response_count)).toBe(1025);
    await asUser(b);
    await expect(
      db.query("select * from public.workspace_campaign_response_counts($1)", [
        aw,
      ]),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role; set role anon");
    await expect(
      db.query("select * from public.workspace_campaign_response_counts($1)", [
        aw,
      ]),
    ).rejects.toThrow(/permission denied/);
    // AI adapters stay disabled by default; DB requests also need an operator-approved feature and plan allowance.
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612110003_ai_draft_requests.sql",
        "utf8",
      ),
    );
    await asUser(a);
    const aiRequest = "80000000-0000-4000-8000-000000000001";
    await expect(
      db.query("select public.begin_campaign_generation($1,$2,$3)", [
        aw,
        ap,
        aiRequest,
      ]),
    ).rejects.toThrow(/not enabled/);
    await db.exec("reset role");
    await db.query(
      "update public.plans set ai_request_limit=3 where key='pilot'",
    );
    await db.query(
      "insert into public.workspace_features(workspace_id,feature_key,enabled) values($1,'ai_campaigns',true) on conflict(workspace_id,feature_key) do update set enabled=true",
      [aw],
    );
    await asUser(a);
    const started = (
      await db.query<{ data: { started: boolean } }>(
        "select public.begin_campaign_generation($1,$2,$3) as data",
        [aw, ap, aiRequest],
      )
    ).rows[0].data;
    expect(started.started).toBe(true);
    const replay = (
      await db.query<{ data: { started: boolean } }>(
        "select public.begin_campaign_generation($1,$2,$3) as data",
        [aw, ap, aiRequest],
      )
    ).rows[0].data;
    expect(replay.started).toBe(false);
    const aiTasks = JSON.stringify([
      {
        kind: "feedback",
        title: "Report findings",
        instruction: "Share your observations",
        required: true,
      },
    ]);
    const aiCampaign = (
      await db.query<{ id: string }>(
        "select public.complete_campaign_generation($1,'AI draft','ai-draft','Collect feedback','A generated draft',$2::jsonb) as id",
        [aiRequest, aiTasks],
      )
    ).rows[0].id;
    expect(
      (
        await db.query<{ source: string }>(
          "select draft_source as source from public.campaigns where id=$1",
          [aiCampaign],
        )
      ).rows[0].source,
    ).toBe("ai");
    expect(
      (
        await db.query<{ id: string }>(
          "select public.complete_campaign_generation($1,'AI draft','ai-draft','Collect feedback','A generated draft',$2::jsonb) as id",
          [aiRequest, aiTasks],
        )
      ).rows[0].id,
    ).toBe(aiCampaign);
    await expect(
      db.query("select public.begin_campaign_generation($1,$2,$3)", [
        aw,
        ap,
        "80000000-0000-4000-8000-000000000002",
      ]),
    ).rejects.toThrow(/allowance exhausted/);
    await asUser(v);
    await expect(
      db.query("select public.begin_campaign_generation($1,$2,$3)", [
        aw,
        ap,
        aiRequest,
      ]),
    ).rejects.toThrow(/Access denied/);
    await asUser(b);
    expect(
      (await db.query("select * from public.ai_draft_requests")).rows,
    ).toHaveLength(0);
    await expect(
      db.query(
        "select public.complete_campaign_generation($1,'Other','other','','',$2::jsonb)",
        [aiRequest, aiTasks],
      ),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role");
    await db.query(
      "update public.plans set ai_request_limit=4 where key='pilot'",
    );
    await asUser(a);
    const failedRequest = "80000000-0000-4000-8000-000000000003";
    await db.query("select public.begin_campaign_generation($1,$2,$3)", [
      aw,
      ap,
      failedRequest,
    ]);
    await db.query("select public.fail_campaign_generation($1)", [
      failedRequest,
    ]);
    const failedReplay = (
      await db.query<{ data: { started: boolean; status: string } }>(
        "select public.begin_campaign_generation($1,$2,$3) as data",
        [aw, ap, failedRequest],
      )
    ).rows[0].data;
    expect(failedReplay).toMatchObject({ started: false, status: "failed" });
    await expect(
      db.query(
        "select public.complete_campaign_generation($1,'Fail','fail','','',$2::jsonb)",
        [failedRequest, aiTasks],
      ),
    ).rejects.toThrow(/no longer active/);
    await expect(
      db.query("select public.begin_campaign_generation($1,$2,$3)", [
        aw,
        ap,
        "80000000-0000-4000-8000-000000000004",
      ]),
    ).rejects.toThrow(/allowance exhausted/);
    await db.exec("reset role; set role anon");
    await expect(
      db.query("select * from public.ai_draft_requests"),
    ).rejects.toThrow(/permission denied/);
    const finalReadiness = (
      await db.query<{
        data: { schema_version: number; ai_draft_pipeline: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(finalReadiness).toMatchObject({
      schema_version: 7,
      ai_draft_pipeline: true,
    });
    // Platform administration is a separate operator grant, never a workspace-owner shortcut.
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612110004_platform_admin.sql",
        "utf8",
      ),
    );
    await asUser(a);
    expect(
      (
        await db.query<{ ok: boolean }>(
          "select public.is_platform_admin() as ok",
        )
      ).rows[0].ok,
    ).toBe(false);
    await expect(db.query("select public.admin_overview()")).rejects.toThrow(
      /Access denied/,
    );
    await expect(
      db.query("select public.admin_set_workspace($1,'early_access',false)", [
        bw,
      ]),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role");
    await db.query(
      "insert into private.platform_admins(user_id,enabled) values($1,true)",
      [a],
    );
    await asUser(a);
    const overview = (
      await db.query<{
        data: { users: number; workspaces: number; responses: number };
      }>("select public.admin_overview() as data")
    ).rows[0].data;
    expect(overview.users).toBe(3);
    expect(overview.workspaces).toBe(2);
    expect(overview.responses).toBe(1025);
    expect(
      (await db.query("select * from public.workspaces")).rows,
    ).toHaveLength(1);
    await expect(
      db.query("select * from private.platform_admins"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query("select public.admin_set_access($1,false)", [a]),
    ).rejects.toThrow(/project operator/);
    await db.query("select public.admin_set_access($1,false)", [b]);
    await asUser(b);
    expect(
      (
        await db.query<{ ok: boolean }>(
          "select public.has_early_access() as ok",
        )
      ).rows[0].ok,
    ).toBe(false);
    await asUser(a);
    await db.query("select public.admin_set_access($1,true)", [b]);
    await db.query(
      "select public.admin_set_workspace($1,'early_access',false)",
      [bw],
    );
    await db.query("select public.admin_set_campaign($1,'archived')", [cid]);
    expect(
      (
        await db.query<{ data: unknown }>(
          "select public.get_published_campaign('alpha','changed-handle') as data",
        )
      ).rows[0].data,
    ).toBeNull();
    await expect(
      db.query("select public.admin_set_campaign($1,'published')", [cid]),
    ).rejects.toThrow(/only archive/);
    const audit = (
      await db.query<{ data: { total: number } }>(
        "select public.admin_directory('audit',1) as data",
      )
    ).rows[0].data;
    expect(audit.total).toBe(4);
    for (const section of ["users", "workspaces", "campaigns"])
      expect(
        (
          await db.query<{ data: { total: number } }>(
            "select public.admin_directory($1,1) as data",
            [section],
          )
        ).rows[0].data.total,
      ).toBeGreaterThan(0);
    await asUser(b);
    await expect(
      db.query("select public.admin_directory('users',1)"),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role; set role anon");
    await expect(db.query("select public.admin_overview()")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("reset role");
    await db.query(
      "update private.early_access set enabled=false where email='a@example.invalid'",
    );
    await asUser(a);
    await expect(db.query("select public.admin_overview()")).rejects.toThrow(
      /Access denied/,
    );
    // Audience/insights upgrade against populated real PostgreSQL tables.
    await db.exec("reset role");
    await db.query(
      "update private.early_access set enabled=true where email='a@example.invalid'",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/202612110005_audience_insights.sql",
        "utf8",
      ),
    );
    await db.query(
      `insert into public.campaign_submissions(campaign_id,workspace_id,participant_name,participant_contact,feedback,consent_at,campaign_revision,task_snapshot,completed_task_ids)
      select $1,$2,'Synthetic person',case when n=1 then 'PILOT@example.invalid' else 'pilot@example.invalid' end,'Synthetic consented answer',now(),77,$3::jsonb,$4::uuid[] from generate_series(1,23) n`,
      [
        cid,
        aw,
        JSON.stringify([{ id: taskId, title: "Revision specific task" }]),
        [taskId],
      ],
    );
    await db.query(
      `insert into public.campaign_submissions(campaign_id,workspace_id,participant_name,participant_contact,feedback,consent_at,campaign_revision,task_snapshot) values($1,$2,'Same name','','No contact A',now(),78,$3::jsonb),($1,$2,'Same name','','No contact B',now(),78,$3::jsonb)`,
      [
        cid,
        aw,
        JSON.stringify([{ id: taskId, title: "Revised optional task" }]),
      ],
    );
    await asUser(a);
    const audience = async (search = "", segment = "all", tag = "", page = 1) =>
      (
        await db.query<{
          data: {
            total: number;
            rows: { contact_key: string; responses: number }[];
            summary: { responses: number };
          };
        }>("select public.workspace_audience($1,$2,$3,$4,$5) as data", [
          aw,
          search,
          segment,
          tag,
          page,
        ])
      ).rows[0].data;
    const allAudience = await audience();
    expect(allAudience.rows.length).toBe(Math.min(20, allAudience.total));
    expect(allAudience.summary.responses).toBe(
      Number(
        (
          await db.query<{ count: string }>(
            "select count(*) from public.campaign_submissions where workspace_id=$1 and consent_at is not null",
            [aw],
          )
        ).rows[0].count,
      ),
    );
    const schema9 = (
      await db.query<{
        data: { schema_version: number; audience_insights: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(schema9).toMatchObject({
      schema_version: 9,
      audience_insights: true,
    });
    const pilot = await audience("pilot@example.invalid");
    expect(pilot.total).toBe(1);
    expect(pilot.rows[0].responses).toBe(23);
    const contactKey = pilot.rows[0].contact_key;
    expect((await audience("Same name")).total).toBe(2);
    expect((await audience("pilot@example.invalid", "returning")).total).toBe(
      1,
    );
    expect((await audience("pilot@example.invalid", "followup")).total).toBe(0);
    await db.query(
      "select public.annotate_audience($1,$2,'Useful test group',array['pilot','pilot','priority'])",
      [aw, contactKey],
    );
    expect((await audience("", "all", "priority")).total).toBe(1);
    const detail = (
      await db.query<{
        data: { rows: unknown[]; annotation: { note: string; tags: string[] } };
      }>("select public.workspace_audience_detail($1,$2,1) as data", [
        aw,
        contactKey,
      ])
    ).rows[0].data;
    expect(detail.rows).toHaveLength(20);
    expect(detail.annotation.note).toBe("Useful test group");
    expect(detail.annotation.tags).toHaveLength(2);
    expect(
      (
        await db.query<{ data: { rows: unknown[] } }>(
          "select public.workspace_audience_detail($1,$2,2) as data",
          [aw, contactKey],
        )
      ).rows[0].data.rows,
    ).toHaveLength(3);
    await expect(
      db.query(
        "select public.annotate_audience($1,$2,'',array['invalid tag'])",
        [aw, contactKey],
      ),
    ).rejects.toThrow(/Invalid annotation/);
    await expect(
      db.query("select public.annotate_audience($1,$2,'','{}')", [
        aw,
        "0".repeat(32),
      ]),
    ).rejects.toThrow(/not found/);
    const insights = (
      await db.query<{
        data: {
          summary: { responses: number };
          daily: unknown[];
          tasks: {
            campaign_revision: number;
            completed: number;
            submissions: number;
          }[];
        };
      }>("select public.workspace_campaign_insights($1) as data", [aw])
    ).rows[0].data;
    expect(insights.summary.responses).toBe(
      Number(
        (
          await db.query<{ count: string }>(
            "select count(*) from public.campaign_submissions where workspace_id=$1",
            [aw],
          )
        ).rows[0].count,
      ),
    );
    expect(insights.daily).toHaveLength(30);
    expect(
      insights.tasks.find((t) => t.campaign_revision === 77),
    ).toMatchObject({ completed: 23, submissions: 23 });
    expect(
      insights.tasks.find((t) => t.campaign_revision === 78),
    ).toMatchObject({ completed: 0, submissions: 2 });
    expect(JSON.stringify(insights)).not.toContain("pilot@example.invalid");
    await expect(
      db.query("select public.workspace_audience($1,'','bad','',1)", [aw]),
    ).rejects.toThrow(/Invalid audience/);
    await expect(
      db.query("select public.workspace_audience($1,'','all','',0)", [aw]),
    ).rejects.toThrow(/Invalid audience/);
    await asUser(v);
    expect((await audience("pilot@example.invalid")).total).toBe(1);
    await expect(
      db.query("select public.annotate_audience($1,$2,'viewer note','{}')", [
        aw,
        contactKey,
      ]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query(
        "update public.audience_annotations set note='bypass' where workspace_id=$1",
        [aw],
      ),
    ).rejects.toThrow(/permission denied/);
    await asUser(b);
    for (const sql of [
      "select public.workspace_audience($1)",
      "select public.workspace_campaign_insights($1)",
      "select public.workspace_audience_detail($1,'" + contactKey + "')",
    ])
      await expect(db.query(sql, [aw])).rejects.toThrow(/Access denied/);
    expect(
      (
        await db.query(
          "select * from public.audience_annotations where workspace_id=$1",
          [aw],
        )
      ).rows,
    ).toHaveLength(0);
    await db.exec("reset role; set role anon");
    await expect(
      db.query("select public.workspace_audience($1)", [aw]),
    ).rejects.toThrow(/permission denied/);
    // Operations upgrade: copy isolation, UTC gates, response caps and safe retries.
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612110006_campaign_operations.sql",
        "utf8",
      ),
    );
    await asUser(a);
    await db.exec("reset role");
    await db.query(
      "insert into public.campaign_tasks(campaign_id,workspace_id,position,kind,title,instruction,required) select $1,$2,0,'feedback','Operations task','Complete the operations test',true where not exists(select 1 from public.campaign_tasks where campaign_id=$1)",
      [cid, aw],
    );
    await asUser(a);
    const copyRequest = "d0000000-0000-4000-8000-000000000001";
    const copyArgs = [
      aw,
      cid,
      "Operations copy",
      "operations-copy",
      copyRequest,
    ];
    const copySql = "select public.duplicate_campaign($1,$2,$3,$4,$5) as id";
    const copyId = (await db.query<{ id: string }>(copySql, copyArgs)).rows[0]
      .id;
    expect((await db.query<{ id: string }>(copySql, copyArgs)).rows[0].id).toBe(
      copyId,
    );
    await expect(
      db.query(copySql, [
        aw,
        cid,
        "Other title",
        "operations-copy",
        copyRequest,
      ]),
    ).rejects.toThrow(/already used/);
    const copyRow = (
      await db.query<{
        status: string;
        published_revision: number;
        responses_paused: boolean;
        starts_at: unknown;
        response_limit: number;
        copied_from: string;
      }>("select * from public.campaigns where id=$1", [copyId])
    ).rows[0];
    expect(copyRow).toMatchObject({
      status: "draft",
      published_revision: 0,
      responses_paused: false,
      starts_at: null,
      response_limit: 10000,
      copied_from: cid,
    });
    expect(
      (
        await db.query(
          "select id from public.campaign_submissions where campaign_id=$1",
          [copyId],
        )
      ).rows,
    ).toHaveLength(0);
    const copyTask = (
      await db.query<{ id: string }>(
        "select id from public.campaign_tasks where campaign_id=$1 order by position",
        [copyId],
      )
    ).rows[0].id;
    expect(copyTask).not.toBe(taskId);
    await db.query(
      "select public.set_campaign_intake($1,$2,now()+interval '1 hour',now()+interval '2 hour',false,2)",
      [aw, copyId],
    );
    await db.query("select public.set_campaign_status($1,$2,'published')", [
      aw,
      copyId,
    ]);
    const publicCopy = async () =>
      (
        await db.query<{ data: { intake: { state: string } } | null }>(
          "select public.get_published_campaign('alpha','operations-copy') as data",
        )
      ).rows[0].data;
    expect(await publicCopy()).toBeNull();
    const entrySql =
      "select public.submit_campaign_entry('alpha','operations-copy','Tester','',ARRAY[$1::uuid],'Useful test feedback',1,$2::uuid,'{}'::jsonb,true) as id";
    const responseId = "d0000000-0000-4000-8000-000000000002";
    await db.exec("reset role; set role anon");
    await expect(db.query(entrySql, [copyTask, responseId])).rejects.toThrow(
      /not accepting/,
    );
    await asUser(a);
    await db.query(
      "select public.set_campaign_intake($1,$2,now()-interval '1 hour',now()+interval '2 hour',false,2)",
      [aw, copyId],
    );
    expect((await publicCopy())?.intake.state).toBe("open");
    await db.exec("reset role; set role anon");
    const firstCopyResponse = (
      await db.query<{ id: string }>(entrySql, [copyTask, responseId])
    ).rows[0].id;
    await asUser(a);
    await db.query(
      "select public.set_campaign_intake($1,$2,null,null,true,2)",
      [aw, copyId],
    );
    expect((await publicCopy())?.intake.state).toBe("paused");
    await db.exec("reset role; set role anon");
    expect(
      (await db.query<{ id: string }>(entrySql, [copyTask, responseId])).rows[0]
        .id,
    ).toBe(firstCopyResponse);
    await expect(
      db.query(entrySql, [copyTask, "d0000000-0000-4000-8000-000000000003"]),
    ).rejects.toThrow(/not accepting/);
    await asUser(a);
    await db.query(
      "select public.set_campaign_intake($1,$2,null,null,false,1)",
      [aw, copyId],
    );
    expect((await publicCopy())?.intake.state).toBe("full");
    await db.exec("reset role; set role anon");
    await expect(
      db.query(entrySql, [copyTask, "d0000000-0000-4000-8000-000000000003"]),
    ).rejects.toThrow(/limit reached/);
    await asUser(a);
    await db.query(
      "select public.set_campaign_intake($1,$2,null,now()-interval '1 second',false,2)",
      [aw, copyId],
    );
    expect((await publicCopy())?.intake.state).toBe("ended");
    await expect(
      db.query("select public.set_campaign_status($1,$2,'published')", [
        aw,
        copyId,
      ]),
    ).rejects.toThrow(/window already ended/);
    await db.exec("reset role; set role anon");
    await expect(
      db.query(entrySql, [copyTask, "d0000000-0000-4000-8000-000000000003"]),
    ).rejects.toThrow(/not accepting/);
    await asUser(a);
    await db.query(
      "select public.set_campaign_intake($1,$2,null,null,false,2)",
      [aw, copyId],
    );
    await expect(
      db.query(
        "select public.set_campaign_intake($1,$2,now()+interval '1 hour',now(),false,2)",
        [aw, copyId],
      ),
    ).rejects.toThrow(/Invalid campaign/);
    await expect(
      db.query(
        "select public.set_campaign_intake($1,$2,null,null,false,10001)",
        [aw, copyId],
      ),
    ).rejects.toThrow(/Invalid campaign/);
    await asUser(v);
    await expect(
      db.query("select public.set_campaign_intake($1,$2,null,null,true,2)", [
        aw,
        copyId,
      ]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query(copySql, [
        aw,
        cid,
        "Viewer copy",
        "viewer-copy",
        "d0000000-0000-4000-8000-000000000004",
      ]),
    ).rejects.toThrow(/Access denied/);
    await asUser(b);
    await expect(
      db.query(copySql, [
        aw,
        cid,
        "Cross copy",
        "cross-copy",
        "d0000000-0000-4000-8000-000000000005",
      ]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query("select public.set_campaign_intake($1,$2,null,null,true,2)", [
        aw,
        copyId,
      ]),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role; set role anon");
    await expect(db.query(copySql, copyArgs)).rejects.toThrow(
      /permission denied/,
    );
    const schema10 = (
      await db.query<{
        data: { schema_version: number; campaign_operations: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(schema10).toMatchObject({
      schema_version: 10,
      campaign_operations: true,
    });
    await db.exec("reset role");
    await db.query(
      "update public.campaign_tasks set instruction='' where id=$1",
      [copyTask],
    );
    await asUser(a);
    await expect(
      db.query("select public.set_campaign_status($1,$2,'published')", [
        aw,
        copyId,
      ]),
    ).rejects.toThrow(/Complete all task/);
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612120001_admin_control_plane.sql",
        "utf8",
      ),
    );
    const schema11 = (
      await db.query<{
        data: { schema_version: number; admin_control_plane: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(schema11).toMatchObject({
      schema_version: 11,
      admin_control_plane: true,
    });
    await asUser(b);
    await expect(
      db.query("select public.admin_upsert_plan('pilot_plus',4,8,12,40)"),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role");
    await db.query(
      "insert into private.platform_admins(user_id,enabled) values($1,true) on conflict(user_id) do update set enabled=true",
      [a],
    );
    await asUser(a);
    await db.query("select public.admin_upsert_plan('pilot_plus',4,8,12,40)");
    await db.query(
      "select public.admin_update_workspace($1,'pilot_plus',true,2,6,3,20,'active')",
      [aw],
    );
    const managed = (
      await db.query<{
        data: {
          rows: {
            effective_project_limit: number;
            effective_ai_limit: number;
            member_rows: unknown[];
            recent_activity: unknown[];
          }[];
        };
      }>("select public.admin_directory('workspaces',1) as data")
    ).rows[0].data.rows.find((row) => row.effective_project_limit === 2);
    expect(managed?.effective_ai_limit).toBe(3);
    expect(managed?.member_rows.length).toBeGreaterThan(0);
    expect(managed?.recent_activity.length).toBeGreaterThan(0);
    await db.exec("reset role");
    await db.query(
      "insert into public.workspace_memberships(workspace_id,user_id,role) values($1,$2,'member') on conflict do nothing",
      [aw, v],
    );
    await asUser(a);
    await db.query("select public.admin_set_membership_role($1,$2,'viewer')", [
      aw,
      v,
    ]);
    await db.exec("reset role");
    await db.query(
      "update public.workspace_memberships set role='owner' where workspace_id=$1 and user_id=$2",
      [aw, v],
    );
    await asUser(a);
    await expect(
      db.query("select public.admin_set_membership_role($1,$2,'viewer')", [
        aw,
        v,
      ]),
    ).rejects.toThrow(/owner role is protected/);
    await db.query(
      "select public.admin_update_workspace($1,'pilot_plus',true,null,null,null,null,'suspended')",
      [aw],
    );
    expect(
      (
        await db.query<{ ok: boolean }>("select private.has_role($1) as ok", [
          aw,
        ])
      ).rows[0].ok,
    ).toBe(false);
    await expect(
      db.query("select public.create_project($1,'Blocked','blocked','')", [aw]),
    ).rejects.toThrow(/Access denied/);
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612120002_admin_account_controls.sql",
        "utf8",
      ),
    );
    await asUser(a);
    await db.query(
      "select public.admin_set_account_status($1,'suspended','Synthetic policy review')",
      [b],
    );
    const accountDetails = (
      await db.query<{
        data: {
          rows: {
            id: string;
            account_status: string;
            recent_activity: unknown[];
          }[];
        };
      }>("select public.admin_account_details(1) as data")
    ).rows[0].data;
    expect(
      accountDetails.rows.find((row) => row.id === b)?.account_status,
    ).toBe("suspended");
    await asUser(b);
    expect(
      (
        await db.query<{ ok: boolean }>(
          "select public.has_early_access() as ok",
        )
      ).rows[0].ok,
    ).toBe(false);
    await expect(
      db.query(
        "select public.admin_set_account_status($1,'suspended','Self lock')",
        [b],
      ),
    ).rejects.toThrow(/Access denied/);
    await asUser(a);
    await db.query("select public.admin_set_account_status($1,'active',null)", [
      b,
    ]);
    await asUser(b);
    expect(
      (
        await db.query<{ ok: boolean }>(
          "select public.has_early_access() as ok",
        )
      ).rows[0].ok,
    ).toBe(true);

    // Migration 13: filtered insights analytics (UTC ranges, campaign filter, trend comparison, task review breakdown)
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612120003_insights_analytics.sql",
        "utf8",
      ),
    );
    await asUser(b);
    await expect(
      db.query(
        "select public.workspace_campaign_insights_filtered($1, 7, null, null, null)",
        [aw],
      ),
    ).rejects.toThrow(/Access denied/);
    await asUser(a);
    // Suspended workspace is denied before reactivation
    await expect(
      db.query(
        "select public.workspace_campaign_insights_filtered($1, 7, $2, null, null)",
        [aw, cid],
      ),
    ).rejects.toThrow(/Access denied/);
    await db.query(
      "select public.admin_update_workspace($1,'pilot_plus',true,null,null,null,null,'active')",
      [aw],
    );
    const filtered7 = (
      await db.query<{
        data: {
          range: { days: number; campaign_id: string | null };
          summary: { responses: number; prev_responses: number };
          campaign_options: { id: string }[];
          daily: { day: string; responses: number; prev_responses: number }[];
          tasks: {
            submissions: number;
            completed: number;
            new_responses: number;
            reviewed: number;
            followup: number;
          }[];
        };
      }>(
        "select public.workspace_campaign_insights_filtered($1, 7, $2, null, null) as data",
        [aw, cid],
      )
    ).rows[0].data;
    expect(filtered7.range.days).toBe(7);
    expect(filtered7.range.campaign_id).toBe(cid);
    expect(filtered7.daily).toHaveLength(7);
    expect(filtered7.summary.responses).toBeGreaterThan(0);
    expect(filtered7.summary.prev_responses).toBe(0);
    expect(filtered7.campaign_options.some((c) => c.id === cid)).toBe(true);
    expect(filtered7.tasks.length).toBeGreaterThan(0);
    expect(
      filtered7.tasks[0].new_responses +
        filtered7.tasks[0].reviewed +
        filtered7.tasks[0].followup,
    ).toBe(filtered7.tasks[0].submissions);
    await expect(
      db.query(
        "select public.workspace_campaign_insights_filtered($1, 30, null, '2026-12-10'::date, '2026-12-01'::date)",
        [aw],
      ),
    ).rejects.toThrow(/Invalid date range/);
    const readiness13 = (
      await db.query<{ data: { schema_version: number; insights_analytics: boolean } }>(
        "select public.mvp_readiness() as data",
      )
    ).rows[0].data;
    expect(readiness13.schema_version).toBe(13);
    expect(readiness13.insights_analytics).toBe(true);

    // Migration 14: honest task outcomes (done / stuck / skipped)
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612120004_task_outcomes.sql",
        "utf8",
      ),
    );
    await asUser(a);
    const cid14 = (
      await db.query<{ id: string }>(
        "select public.create_campaign($1,$2,'Outcome Pilot','outcome-pilot','Test honest outcomes','Summary','manual',$3::jsonb) as id",
        [
          aw,
          ap,
          JSON.stringify([
            {
              kind: "test",
              title: "Connect wallet",
              instruction: "Try connecting your wallet.",
              required: true,
            },
            {
              kind: "feedback",
              title: "Optional bonus check",
              instruction: "Try the optional flow.",
              required: false,
            },
          ]),
        ],
      )
    ).rows[0].id;
    await db.query("select public.set_campaign_status($1, $2, 'published')", [
      aw,
      cid14,
    ]);
    await db.exec("reset role; set role anon");
    const pub14 = (
      await db.query<{
        data: {
          campaign: { slug: string; revision: number };
          tasks: { id: string; required: boolean }[];
        };
      }>("select public.get_published_campaign('alpha','outcome-pilot') as data")
    ).rows[0].data;
    const reqId14 = pub14.tasks.find((t) => t.required)!.id;
    const optId14 = pub14.tasks.find((t) => !t.required)!.id;
    // Required task marked stuck WITHOUT note must be rejected
    await expect(
      db.query(
        "select public.submit_campaign_entry('alpha',$1,'Stuck User','', '{}'::uuid[],'Hit a blocker',$2,$3,'{}'::jsonb,true,$4::jsonb)",
        [
          pub14.campaign.slug,
          pub14.campaign.revision,
          "90000000-0000-4000-8000-000000000001",
          JSON.stringify({ [reqId14]: "stuck" }),
        ],
      ),
    ).rejects.toThrow(/required tasks/);
    // Required task marked skipped must be rejected
    await expect(
      db.query(
        "select public.submit_campaign_entry('alpha',$1,'Skip User','', '{}'::uuid[],'Tried skipping',$2,$3,'{}'::jsonb,true,$4::jsonb)",
        [
          pub14.campaign.slug,
          pub14.campaign.revision,
          "90000000-0000-4000-8000-000000000002",
          JSON.stringify({ [reqId14]: "skipped" }),
        ],
      ),
    ).rejects.toThrow(/required tasks/);
    // Required task marked stuck WITH a brief note + optional task skipped succeeds and does NOT inflate completed_task_ids
    const stuckSubId = (
      await db.query<{ id: string }>(
        "select public.submit_campaign_entry('alpha',$1,'Honest Tester','', '{}'::uuid[],'Button froze on step 1',$2,$3,$4::jsonb,true,$5::jsonb) as id",
        [
          pub14.campaign.slug,
          pub14.campaign.revision,
          "90000000-0000-4000-8000-000000000003",
          JSON.stringify({ [reqId14]: "Wallet connect button did not respond" }),
          JSON.stringify({ [reqId14]: "stuck", [optId14]: "skipped" }),
        ],
      )
    ).rows[0].id;
    await asUser(a);
    const stuckRow = (
      await db.query<{
        completed_task_ids: string[];
        task_outcomes: Record<string, string>;
      }>(
        "select completed_task_ids, task_outcomes from public.campaign_submissions where id=$1",
        [stuckSubId],
      )
    ).rows[0];
    expect(stuckRow.completed_task_ids).toEqual([]);
    expect(stuckRow.task_outcomes).toEqual({
      [reqId14]: "stuck",
      [optId14]: "skipped",
    });
    const insights14 = (
      await db.query<{
        data: { tasks: { task_id: string; stuck: number; skipped: number }[] };
      }>(
        "select public.workspace_campaign_insights_filtered($1, 7, $2, null, null) as data",
        [aw, cid14],
      )
    ).rows[0].data;
    expect(
      insights14.tasks.find((t) => t.task_id === reqId14)?.stuck,
    ).toBe(1);
    expect(
      insights14.tasks.find((t) => t.task_id === optId14)?.skipped,
    ).toBe(1);
    const readiness14 = (
      await db.query<{
        data: { schema_version: number; task_outcomes: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(readiness14.schema_version).toBe(14);
    expect(readiness14.task_outcomes).toBe(true);

    // Migration 15: campaign themes & workspace brand kit
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612120005_campaign_themes.sql",
        "utf8",
      ),
    );
    const darkTheme = {
      preset: "dark-protocol",
      accentColor: "#c6f432",
      backgroundColor: "#0b0f17",
      cardColor: "#131a27",
      textColor: "#f1f5f9",
      eyebrow: "Testnet Sprint",
    };
    await asUser(b);
    await expect(
      db.query("select public.set_campaign_theme($1, $2, $3::jsonb)", [
        aw,
        cid14,
        JSON.stringify(darkTheme),
      ]),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query("select public.set_workspace_brand_kit($1, $2::jsonb)", [
        aw,
        JSON.stringify(darkTheme),
      ]),
    ).rejects.toThrow(/Access denied/);
    await asUser(a);
    await db.query("select public.set_campaign_theme($1, $2, $3::jsonb)", [
      aw,
      cid14,
      JSON.stringify(darkTheme),
    ]);
    await db.query("select public.set_workspace_brand_kit($1, $2::jsonb)", [
      aw,
      JSON.stringify(darkTheme),
    ]);
    // Draft theme change must NOT alter the already-published snapshot until re-published
    await db.exec("reset role; set role anon");
    const beforePubTheme = (
      await db.query<{
        data: { campaign: { theme_config?: Record<string, unknown> } };
      }>("select public.get_published_campaign('alpha','outcome-pilot') as data")
    ).rows[0].data;
    expect(beforePubTheme.campaign.theme_config?.preset).toBeUndefined();
    await asUser(a);
    await db.query("select public.set_campaign_status($1, $2, 'published')", [
      aw,
      cid14,
    ]);
    await db.exec("reset role; set role anon");
    const afterPubTheme = (
      await db.query<{
        data: { campaign: { theme_config?: { preset?: string; eyebrow?: string } } };
      }>("select public.get_published_campaign('alpha','outcome-pilot') as data")
    ).rows[0].data;
    expect(afterPubTheme.campaign.theme_config?.preset).toBe("dark-protocol");
    expect(afterPubTheme.campaign.theme_config?.eyebrow).toBe("Testnet Sprint");
    const readiness15 = (
      await db.query<{
        data: { schema_version: number; campaign_themes: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(readiness15.schema_version).toBe(15);
    expect(readiness15.campaign_themes).toBe(true);

    // Migration 16: interactive blocks (quiz, poll, rating) + Brand Kit inheritance
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/202612130001_interactive_blocks.sql",
        "utf8",
      ),
    );
    await asUser(a);
    const cid16 = (
      await db.query<{ id: string }>(
        "select public.create_campaign($1,$2,'Interactive Pilot','interactive-pilot','Test blocks','Short participant intro','manual',$3::jsonb) as id",
        [
          aw,
          ap,
          JSON.stringify([
            {
              kind: "quiz",
              title: "Risk check",
              instruction: "What protects downside?",
              required: true,
              config: {
                options: ["Stop-loss", "No plan"],
                correctOptionIndex: 0,
              },
            },
            {
              kind: "poll",
              title: "Preferred chain",
              instruction: "Vote for your favorite testnet",
              required: false,
              config: { options: ["Base", "Arbitrum"] },
            },
            {
              kind: "rating",
              title: "Rate onboarding",
              instruction: "How clear was the setup?",
              required: true,
              config: { scale: 5, lowLabel: "Confusing", highLabel: "Clear" },
            },
          ]),
        ],
      )
    ).rows[0].id;
    await db.query("select public.set_campaign_status($1, $2, 'published')", [
      aw,
      cid16,
    ]);
    await db.exec("reset role; set role anon");
    const pub16 = (
      await db.query<{
        data: {
          campaign: { theme_config?: { preset?: string } };
          tasks: {
            kind: string;
            config?: { options?: string[]; scale?: number };
          }[];
        };
      }>(
        "select public.get_published_campaign('alpha','interactive-pilot') as data",
      )
    ).rows[0].data;
    expect(pub16.campaign.theme_config?.preset).toBe("dark-protocol");
    expect(pub16.tasks.map((t) => t.kind)).toEqual(["quiz", "poll", "rating"]);
    expect(pub16.tasks[0].config?.options).toEqual(["Stop-loss", "No plan"]);
    expect(pub16.tasks[2].config?.scale).toBe(5);
    const readiness16 = (
      await db.query<{
        data: { schema_version: number; interactive_blocks: boolean };
      }>("select public.mvp_readiness() as data")
    ).rows[0].data;
    expect(readiness16.schema_version).toBe(16);
    expect(readiness16.interactive_blocks).toBe(true);

    // Failed AI attempt after migration 16 must refund the reserved workspace unit
    await asUser(a);
    const unitsBefore = (
      await db.query<{ total: string }>(
        "select coalesce(sum(units), 0)::text as total from public.usage_events where workspace_id=$1",
        [aw],
      )
    ).rows[0].total;
    const refundReqId = "91000000-0000-4000-8000-000000000001";
    await db.query("select public.begin_campaign_generation($1,$2,$3)", [
      aw,
      ap,
      refundReqId,
    ]);
    await db.query("select public.fail_campaign_generation($1)", [refundReqId]);
    const unitsAfter = (
      await db.query<{ total: string }>(
        "select coalesce(sum(units), 0)::text as total from public.usage_events where workspace_id=$1",
        [aw],
      )
    ).rows[0].total;
    expect(unitsAfter).toBe(unitsBefore);
  } finally {
    await db.close();
  }
});

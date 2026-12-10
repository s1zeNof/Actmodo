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
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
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
  } finally {
    await db.close();
  }
});

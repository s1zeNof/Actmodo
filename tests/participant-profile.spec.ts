import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { profileUpdateSchema } from "../lib/application/profile-validation";

test("profile interests validation allows up to 8 curated tags and rejects unknown/excess tags", () => {
  expect(
    profileUpdateSchema.safeParse({
      displayName: "Alex",
      username: "alex_builder",
      bio: "",
      language: "en",
      timezone: "UTC",
      interests: ["defi", "testnets", "solana", "product_testing"],
    }).success,
  ).toBe(true);

  expect(
    profileUpdateSchema.safeParse({
      displayName: "Alex",
      username: "alex_builder",
      bio: "",
      language: "en",
      timezone: "UTC",
      interests: [
        "defi",
        "testnets",
        "trading",
        "solana",
        "evm",
        "ai",
        "product_testing",
        "security",
        "community",
      ],
    }).success,
  ).toBe(false);

  expect(
    profileUpdateSchema.safeParse({
      displayName: "Alex",
      username: "alex_builder",
      bio: "",
      language: "en",
      timezone: "UTC",
      interests: ["not_a_real_interest"],
    }).success,
  ).toBe(false);
});

test("Migration 21 isolates participant progress and activity, keeps anon participation working, and never grants workspace access", async () => {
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
      "202612140001_participant_profile.sql",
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

    // User A creates workspace, updates profile interests, publishes campaign
    await asUser(userA);
    const wsRes = await db.query<{ create_workspace: string }>(
      "select public.create_workspace('Beta Protocol', 'beta-protocol', 'Core', 'Alice')",
    );
    const wid = wsRes.rows[0].create_workspace;
    await db.query(
      "select public.update_my_profile($1,$2,$3,$4,$5,$6::text[])",
      ["Alice", "alice_founder", "Founder", "en", "UTC", ["defi", "testnets", "solana"]],
    );
    const profRes = await db.query<{ interests: string[] }>(
      "select interests from public.profiles where id = $1",
      [userA],
    );
    expect(profRes.rows[0].interests).toEqual(["defi", "solana", "testnets"]);

    const projRes = await db.query<{ id: string }>(
      "select id from public.projects where workspace_id = $1 limit 1",
      [wid],
    );
    const pid = projRes.rows[0].id;
    const campRes = await db.query<{ create_campaign: string }>(
      "select public.create_campaign($1, $2, 'Testnet Sprint', 'testnet-sprint', 'Test swap', 'Try our testnet', 'manual', $3::jsonb)",
      [
        wid,
        pid,
        JSON.stringify([
          { kind: "proof", title: "Share tx link", instruction: "Paste link", required: true, config: { proofKind: "url" } },
          { kind: "bug_report", title: "Report bug", instruction: "Log bugs", required: true },
        ]),
      ],
    );
    const cid = campRes.rows[0].create_campaign;
    await db.query("select public.set_campaign_status($1, $2, 'published')", [wid, cid]);

    // Anonymous visitor participates without login
    await db.exec("reset role; set role anon");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    const pub = await db.query<{
      get_published_campaign: {
        campaign: { revision: number };
        tasks: { id: string; kind: string }[];
      };
    }>("select public.get_published_campaign('beta-protocol', 'testnet-sprint')");
    const tasks = pub.rows[0].get_published_campaign.tasks;
    const rev = pub.rows[0].get_published_campaign.campaign.revision;
    const byKind = Object.fromEntries(tasks.map((t) => [t.kind, t.id]));

    await db.query(
      "select public.submit_campaign_entry('beta-protocol','testnet-sprint','Anon','',$1::uuid[],'Smooth test',$2,$3,$4::jsonb,true,$5::jsonb)",
      [
        tasks.map((t) => t.id),
        rev,
        "70000000-0000-0000-0000-000000000001",
        JSON.stringify({
          [byKind.proof]: "Proof [url]: https://explorer.example.com/tx/anon",
          [byKind.bug_report]: "Bug report [none]: No issues encountered",
        }),
        JSON.stringify(Object.fromEntries(tasks.map((t) => [t.id, "done"]))),
      ],
    );

    // User B (NOT a member of User A's workspace) saves cross-device progress
    await asUser(userB);
    // Confirm User B has ZERO access to User A's private workspace
    const bWorkspaces = await db.query("select id from public.workspaces");
    expect(bWorkspaces.rows).toHaveLength(0);

    await db.query(
      "select public.save_my_campaign_progress('beta-protocol','testnet-sprint',$1,$2::jsonb,$3::jsonb,$4::jsonb)",
      [
        rev,
        JSON.stringify({ [byKind.proof]: "done" }),
        JSON.stringify({ [byKind.proof]: "Proof [url]: https://explorer.example.com/tx/b" }),
        JSON.stringify({ [byKind.proof]: "https://explorer.example.com/tx/b" }),
      ],
    );

    const fetched = await db.query<{
      get_my_campaign_progress: { outcomes: Record<string, string> };
    }>(
      "select public.get_my_campaign_progress('beta-protocol','testnet-sprint',$1)",
      [rev],
    );
    expect(fetched.rows[0].get_my_campaign_progress.outcomes[byKind.proof]).toBe("done");

    const actBefore = await db.query<{
      get_my_participant_activity: {
        stats: Record<string, number>;
        in_progress: unknown[];
        completed: unknown[];
      };
    }>("select public.get_my_participant_activity()");
    expect(actBefore.rows[0].get_my_participant_activity.stats).toMatchObject({
      completed_campaigns: 0,
      in_progress_campaigns: 1,
    });

    // User A cannot see User B's progress
    await asUser(userA);
    const aProgressRows = await db.query("select * from public.participant_campaign_progress");
    expect(aProgressRows.rows).toHaveLength(0);

    // User B submits campaign while signed in -> progress cleared & history recorded
    await asUser(userB);
    await db.query(
      "select public.submit_campaign_entry('beta-protocol','testnet-sprint','Bob','bob@example.com',$1::uuid[],'Found UI lag',$2,$3,$4::jsonb,true,$5::jsonb)",
      [
        tasks.map((t) => t.id),
        rev,
        "70000000-0000-0000-0000-000000000002",
        JSON.stringify({
          [byKind.proof]: "Proof [url]: https://explorer.example.com/tx/b",
          [byKind.bug_report]: "Bug report [high]: Modal overlaps on mobile",
        }),
        JSON.stringify(Object.fromEntries(tasks.map((t) => [t.id, "done"]))),
      ],
    );

    const actAfter = await db.query<{
      get_my_participant_activity: {
        stats: Record<string, number>;
        in_progress: unknown[];
        completed: { has_bug_report: boolean }[];
      };
    }>("select public.get_my_participant_activity()");
    expect(actAfter.rows[0].get_my_participant_activity.stats).toMatchObject({
      completed_campaigns: 1,
      in_progress_campaigns: 0,
      total_submissions: 1,
      bug_reports_submitted: 1,
      proofs_submitted: 1,
    });
    expect(actAfter.rows[0].get_my_participant_activity.completed[0].has_bug_report).toBe(true);

    // User A's own participant activity does not include User B's submission
    await asUser(userA);
    const actA = await db.query<{
      get_my_participant_activity: { stats: Record<string, number> };
    }>("select public.get_my_participant_activity()");
    expect(actA.rows[0].get_my_participant_activity.stats.total_submissions).toBe(0);

    // Readiness check reports schema_version 21
    const readiness = await db.query<{ mvp_readiness: Record<string, unknown> }>(
      "select public.mvp_readiness()",
    );
    expect(readiness.rows[0].mvp_readiness).toMatchObject({
      schema_version: 21,
      participant_profile: true,
      rls_enabled: true,
    });
  } finally {
    await db.close();
  }
});

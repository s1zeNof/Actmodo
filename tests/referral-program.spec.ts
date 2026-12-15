import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { normalizeReferralCode } from "../lib/application/referrals";

test("normalizeReferralCode accepts valid codes/usernames and rejects malformed input", () => {
  expect(normalizeReferralCode("  Alex_Builder-1  ")).toBe("alex_builder-1");
  expect(normalizeReferralCode("9a8b7c6d5e")).toBe("9a8b7c6d5e");
  expect(normalizeReferralCode("ab")).toBe("");
  expect(normalizeReferralCode("-leading-dash")).toBe("");
  expect(normalizeReferralCode("bad space")).toBe("");
  expect(normalizeReferralCode("drop;table")).toBe("");
  expect(normalizeReferralCode("a".repeat(31))).toBe("");
  expect(normalizeReferralCode(null)).toBe("");
});

test("Migration 22 enforces referral anti-abuse, activation-gated one-time AI bonuses, milestones, and RLS", async () => {
  test.setTimeout(90000);
  const db = new PGlite();
  const userA = "20000000-0000-0000-0000-000000000001";
  const userB = "20000000-0000-0000-0000-000000000002";
  const userC = "20000000-0000-0000-0000-000000000003";
  const userD = "20000000-0000-0000-0000-000000000004";
  const userE = "20000000-0000-0000-0000-000000000005";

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
      insert into auth.users(id, email, email_confirmed_at) values
        ('${userA}','a@example.invalid',now()),
        ('${userB}','b@example.invalid',now()),
        ('${userC}','c@example.invalid',now()),
        ('${userD}','d@example.invalid',now()),
        ('${userE}','e@example.invalid',now());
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
      "202612140002_referral_program.sql",
    ];
    for (const file of migrations) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
    await db.exec(
      "insert into private.early_access(email) values('a@example.invalid'),('b@example.invalid'),('c@example.invalid'),('d@example.invalid'),('e@example.invalid')",
    );

    const asUser = async (id: string) => {
      await db.exec("reset role; set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
        id,
      ]);
    };

    const createAndPublishCampaign = async (
      uid: string,
      wsName: string,
      wsSlug: string,
      campSlug: string,
    ) => {
      await asUser(uid);
      const wsRes = await db.query<{ create_workspace: string }>(
        "select public.create_workspace($1, $2, 'Core', 'Builder')",
        [wsName, wsSlug],
      );
      const wid = wsRes.rows[0].create_workspace;
      const projRes = await db.query<{ id: string }>(
        "select id from public.projects where workspace_id = $1 limit 1",
        [wid],
      );
      const pid = projRes.rows[0].id;
      const campRes = await db.query<{ create_campaign: string }>(
        "select public.create_campaign($1, $2, 'Launch Sprint', $3, 'Validate onboarding', 'Try the app', 'manual', $4::jsonb)",
        [
          wid,
          pid,
          campSlug,
          JSON.stringify([
            {
              kind: "action",
              title: "Try flow",
              instruction: "Complete onboarding and note friction",
              required: true,
            },
          ]),
        ],
      );
      const cid = campRes.rows[0].create_campaign;
      await db.query("select public.set_campaign_status($1, $2, 'published')", [
        wid,
        cid,
      ]);
      return { wid, cid };
    };

    // User A creates two workspaces and picks wsA2 as the reward destination
    await asUser(userA);
    const wsA1Res = await db.query<{ create_workspace: string }>(
      "select public.create_workspace('Alpha One', 'alpha-one', 'Core', 'Alice')",
    );
    const wsA1 = wsA1Res.rows[0].create_workspace;
    const wsA2Res = await db.query<{ create_workspace: string }>(
      "select public.create_workspace('Alpha Two', 'alpha-two', 'Core', 'Alice')",
    );
    const wsA2 = wsA2Res.rows[0].create_workspace;

    await db.query(
      "select public.update_my_profile($1,$2,$3,$4,$5,$6::text[])",
      ["Alice", "alice_ref", "Founder", "en", "UTC", ["defi"]],
    );
    await db.query("select public.set_my_referral_workspace($1)", [wsA2]);

    const summaryA0 = await db.query<{
      get_my_referral_summary: {
        referral_code: string;
        username: string;
        referral_workspace_id: string;
        clicks: number;
      };
    }>("select public.get_my_referral_summary()");
    const codeA = summaryA0.rows[0].get_my_referral_summary.referral_code;
    expect(codeA).toMatch(/^[a-z0-9]{6,16}$/);
    expect(summaryA0.rows[0].get_my_referral_summary.username).toBe(
      "alice_ref",
    );
    expect(
      summaryA0.rows[0].get_my_referral_summary.referral_workspace_id,
    ).toBe(wsA2);

    // Anon clicks both /r/<code> and /r/<username>
    await db.exec("reset role; set role anon");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    const click1 = await db.query<{ record_referral_click: boolean }>(
      "select public.record_referral_click($1)",
      [codeA],
    );
    const click2 = await db.query<{ record_referral_click: boolean }>(
      "select public.record_referral_click('alice_ref')",
    );
    const clickMiss = await db.query<{ record_referral_click: boolean }>(
      "select public.record_referral_click('nonexistent_code')",
    );
    expect(click1.rows[0].record_referral_click).toBe(true);
    expect(click2.rows[0].record_referral_click).toBe(true);
    expect(clickMiss.rows[0].record_referral_click).toBe(false);

    // Self-referral is rejected
    await asUser(userA);
    await expect(
      db.query("select public.claim_referral_attribution($1)", [codeA]),
    ).rejects.toThrow(/own referral/i);
    await expect(
      db.query("select public.claim_referral_attribution('alice_ref')"),
    ).rejects.toThrow(/own referral/i);

    // User B cannot point their reward workspace to User A's workspace
    await asUser(userB);
    await expect(
      db.query("select public.set_my_referral_workspace($1)", [wsA2]),
    ).rejects.toThrow(/workspace you own/i);

    // User B claims User A's referral code -> registered, zero rewards yet
    await db.query("select public.claim_referral_attribution('alice_ref')");
    await expect(
      db.query("select public.claim_referral_attribution($1)", [codeA]),
    ).rejects.toThrow(/already been applied/i);

    await asUser(userA);
    const summaryABeforePublish = await db.query<{
      get_my_referral_summary: {
        clicks: number;
        registered_count: number;
        activated_count: number;
        ai_units_earned: number;
      };
    }>("select public.get_my_referral_summary()");
    expect(summaryABeforePublish.rows[0].get_my_referral_summary).toMatchObject(
      {
        clicks: 2,
        registered_count: 1,
        activated_count: 0,
        ai_units_earned: 0,
      },
    );

    // Read base plan limit for wsA1 / wsA2 before activation
    const baseLimits = await db.query<{
      id: string;
      ai_request_limit_override: number | null;
      base_limit: number;
    }>(
      `select w.id, w.ai_request_limit_override, p.ai_request_limit as base_limit
       from public.workspaces w join public.plans p on p.key = w.plan_key
       where w.id in ($1, $2)`,
      [wsA1, wsA2],
    );
    const baseLimit = baseLimits.rows[0].base_limit;

    // User B creates workspace & publishes first campaign -> triggers +5 to wsA2 and +3 to wsB
    const { wid: wsB, cid: campB } = await createAndPublishCampaign(
      userB,
      "Beta Lab",
      "beta-lab",
      "beta-sprint",
    );

    // Republishing must NOT double-grant bonuses
    await asUser(userB);
    await db.query("select public.set_campaign_status($1, $2, 'published')", [
      wsB,
      campB,
    ]);

    const wsBState = await db.query<{ ai_request_limit_override: number }>(
      "select ai_request_limit_override from public.workspaces where id = $1",
      [wsB],
    );
    expect(wsBState.rows[0].ai_request_limit_override).toBe(baseLimit + 3);

    await asUser(userA);
    const wsAStates = await db.query<{
      id: string;
      ai_request_limit_override: number | null;
    }>(
      "select id, ai_request_limit_override from public.workspaces where id in ($1, $2)",
      [wsA1, wsA2],
    );
    const mapA = Object.fromEntries(
      wsAStates.rows.map((r) => [r.id, r.ai_request_limit_override]),
    );
    // Only designated workspace wsA2 gets the one-time bonus; wsA1 remains untouched
    expect(mapA[wsA1]).toBeNull();
    expect(mapA[wsA2]).toBe(baseLimit + 5);

    // Users C and D claim and publish -> triggers 3-activation milestone (+10 bonus AI units)
    await asUser(userC);
    await db.query("select public.claim_referral_attribution($1)", [codeA]);
    await createAndPublishCampaign(userC, "Gamma Lab", "gamma-lab", "gamma-1");

    await asUser(userD);
    await db.query("select public.claim_referral_attribution($1)", [codeA]);
    await createAndPublishCampaign(userD, "Delta Lab", "delta-lab", "delta-1");

    await asUser(userA);
    const summaryAAfter3 = await db.query<{
      get_my_referral_summary: {
        registered_count: number;
        activated_count: number;
        ai_units_earned: number;
        rewards: { label: string; ai_units: number }[];
      };
    }>("select public.get_my_referral_summary()");
    // 3 * 5 + 10 milestone = 25 AI units
    expect(summaryAAfter3.rows[0].get_my_referral_summary).toMatchObject({
      registered_count: 3,
      activated_count: 3,
      ai_units_earned: 25,
    });
    expect(summaryAAfter3.rows[0].get_my_referral_summary.rewards).toHaveLength(
      4,
    );

    const wsA2After3 = await db.query<{ ai_request_limit_override: number }>(
      "select ai_request_limit_override from public.workspaces where id = $1",
      [wsA2],
    );
    expect(wsA2After3.rows[0].ai_request_limit_override).toBe(baseLimit + 25);

    // User E publishes first -> retroactive referral claim must fail
    await createAndPublishCampaign(userE, "Echo Lab", "echo-lab", "echo-1");
    await expect(
      db.query("select public.claim_referral_attribution($1)", [codeA]),
    ).rejects.toThrow(/before publishing/i);

    // RLS isolation: User B only sees their own 1 welcome reward, never User A's 4 rewards
    await asUser(userB);
    const bRewards = await db.query("select * from public.referral_rewards");
    expect(bRewards.rows).toHaveLength(1);
    await expect(
      db.query("select public.admin_referral_overview()"),
    ).rejects.toThrow(/Access denied/i);

    // Grant platform admin to User A -> admin_referral_overview works
    await db.exec("reset role");
    await db.query(
      "insert into private.platform_admins(user_id, enabled) values($1, true)",
      [userA],
    );
    await asUser(userA);
    const adminOverview = await db.query<{
      admin_referral_overview: Record<string, number>;
    }>("select public.admin_referral_overview()");
    expect(adminOverview.rows[0].admin_referral_overview).toEqual({
      total_clicks: 2,
      total_registered: 3,
      total_activated: 3,
      total_bonus_units: 34, // 25 to A + 3 each to B, C, D
    });

    // Readiness check reports schema_version 22
    const readiness = await db.query<{
      mvp_readiness: Record<string, unknown>;
    }>("select public.mvp_readiness()");
    expect(readiness.rows[0].mvp_readiness).toMatchObject({
      schema_version: 22,
      referral_program: true,
      rls_enabled: true,
    });
  } finally {
    await db.close();
  }
});

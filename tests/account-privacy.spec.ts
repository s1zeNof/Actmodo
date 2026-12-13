import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { personalAccountExport } from "../lib/application/personal-export";
test("personal export allowlists Auth metadata and excludes tokens", () => {
  const result = personalAccountExport(
    {
      id: "self",
      email: "self@example.invalid",
      user_metadata: {
        name: "Self",
        access_token: "SECRET",
        refresh_token: "SECRET",
        custom_secret: "SECRET",
      },
      identities: [{ provider: "google", created_at: "2026-01-01" }],
    },
    {},
  );
  expect(JSON.stringify(result)).not.toContain("SECRET");
  expect(result.account.metadata).toEqual({ name: "Self" });
});
test("privacy migration isolates personal exports and closure requests, blocks sole owners, and restricts admin review", async () => {
  test.setTimeout(60000);
  const db = new PGlite();
  const userA = "10000000-0000-0000-0000-000000000001";
  const userB = "10000000-0000-0000-0000-000000000002";
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; grant usage on schema auth to authenticated;
      create table auth.users(
        id uuid primary key,
        email text,
        email_confirmed_at timestamptz,
        last_sign_in_at timestamptz,
        created_at timestamptz not null default now()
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
    ];
    for (const file of migrations) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
    await db.exec(
      "insert into private.early_access(email) values('a@example.invalid'),('b@example.invalid')",
    );

    const asUser = async (id: string) => {
      await db.exec("reset role; set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
        id,
      ]);
    };

    await asUser(userA);
    await db.query(
      "select public.update_my_profile('Alice','alice_self','Private Alice bio','en','UTC')",
    );
    const w = await db.query<{ id: string }>(
      "select public.create_workspace('Alpha','alpha','Project A','Project') as id",
    );
    const wid = w.rows[0].id;
    const blockers = await db.query<{ data: { id: string; name: string }[] }>(
      "select public.account_closure_blockers() as data",
    );
    expect(blockers.rows[0].data).toMatchObject([{ id: wid, name: "Alpha" }]);
    await expect(
      db.query("select public.request_account_closure('DELETE',true)"),
    ).rejects.toThrow(/Transfer sole/);
    await expect(
      db.query("select public.request_account_closure('WRONG',true)"),
    ).rejects.toThrow(/confirmation/);
    // Test another owner who shares the workspace and therefore has broad team visibility.
    await db.exec("reset role");
    await db.query(
      "insert into public.workspace_memberships(workspace_id,user_id,role) values($1,$2,'owner')",
      [wid, userB],
    );
    await db.query(
      "insert into public.audit_events(workspace_id,actor_id,event_type) select $1,$2,'alice-private-action' from generate_series(1,205)",
      [wid, userA],
    );
    await db.query(
      "insert into public.audit_events(workspace_id,actor_id,event_type) values($1,$2,'bob-own-action')",
      [wid, userB],
    );
    await asUser(userA);
    const a = await db.query<{ data: { recent_audit_events: unknown[] } }>(
      "select public.export_my_personal_data() as data",
    );
    expect(a.rows[0].data.recent_audit_events).toHaveLength(200);
    const request = await db.query<{ id: string }>(
      "select public.request_account_closure('DELETE',true) as id",
    );
    const id = request.rows[0].id;
    const repeat = await db.query<{ id: string }>(
      "select public.request_account_closure('DELETE',true) as id",
    );
    expect(repeat.rows[0].id).toBe(id);
    await asUser(userB);
    const b = await db.query<{ data: Record<string, unknown> }>(
      "select public.export_my_personal_data() as data",
    );
    expect(JSON.stringify(b.rows[0].data)).not.toContain("Private Alice bio");
    expect(JSON.stringify(b.rows[0].data)).not.toContain(
      "alice-private-action",
    );
    expect(JSON.stringify(b.rows[0].data)).not.toContain(userA);
    expect(b.rows[0].data.memberships).toMatchObject([
      { workspace_name: "Alpha", role: "owner" },
    ]);
    expect(
      (await db.query("select * from public.account_deletion_requests")).rows,
    ).toHaveLength(0);
    await expect(
      db.query("select public.cancel_account_closure($1)", [id]),
    ).rejects.toThrow(/unavailable/);
    await expect(
      db.query(
        "insert into public.account_deletion_requests(user_id) values($1)",
        [userA],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "update public.account_deletion_requests set status='reviewed' where id=$1",
        [id],
      ),
    ).rejects.toThrow();
    await expect(
      db.query("select public.admin_account_closures()"),
    ).rejects.toThrow(/denied/);
    await expect(
      db.query("select public.admin_review_account_closure($1)", [id]),
    ).rejects.toThrow(/denied/);
    await db.exec("reset role");
    await db.query(
      "insert into private.platform_admins(user_id,enabled) values($1,true)",
      [userB],
    );
    await asUser(userB);
    expect(
      JSON.stringify(
        (await db.query("select public.admin_account_closures()")).rows,
      ),
    ).toContain(id);
    await db.query("select public.admin_review_account_closure($1)", [id]);
    await asUser(userA);
    expect(
      (
        await db.query<{ status: string }>(
          "select status from public.account_deletion_requests",
        )
      ).rows[0].status,
    ).toBe("reviewed");
    await db.query("select public.cancel_account_closure($1)", [id]);
    expect(
      (
        await db.query<{ status: string }>(
          "select status from public.account_deletion_requests",
        )
      ).rows[0].status,
    ).toBe("cancelled");
    // Recheck ownership at request time after another owner's role is changed.
    await db.exec("reset role");
    await db.query(
      "delete from public.workspace_memberships where workspace_id=$1 and user_id=$2",
      [wid, userB],
    );
    await asUser(userA);
    await expect(
      db.query("select public.request_account_closure('DELETE',true)"),
    ).rejects.toThrow(/Transfer sole/);
    await db.exec("reset role");
    expect(
      (await db.query("select * from public.workspaces where id=$1", [wid]))
        .rows,
    ).toHaveLength(1);
    expect(
      (
        await db.query(
          "select * from public.audit_events where workspace_id=$1",
          [wid],
        )
      ).rows.length,
    ).toBeGreaterThan(200);
    await db.exec("set role anon");
    await expect(
      db.query("select public.export_my_personal_data()"),
    ).rejects.toThrow();
    await expect(
      db.query("select * from public.account_deletion_requests"),
    ).rejects.toThrow();
  } finally {
    await db.close();
  }
});

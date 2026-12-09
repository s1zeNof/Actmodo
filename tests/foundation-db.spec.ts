import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
test("PostgreSQL migration enforces real tenant isolation, roles, quotas and invitations", async () => {
  test.setTimeout(60000);
  const db = new PGlite();
  const a = "10000000-0000-0000-0000-000000000001",
    b = "10000000-0000-0000-0000-000000000002",
    v = "10000000-0000-0000-0000-000000000003",
    outsider = "10000000-0000-0000-0000-000000000004";
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      insert into auth.users values('${a}','a@example.invalid',now()),('${b}','b@example.invalid',now()),('${v}','v@example.invalid',now()),('${outsider}','outside@example.invalid',now());`);
    await db.exec(
      readFileSync("supabase/migrations/202612090001_foundation.sql", "utf8"),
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
    const ap = (await rpc<{ id: string }>("select id from public.projects"))[0]
      .id;
    await expect(
      db.query(
        "update public.workspace_memberships set role='owner' where user_id=$1",
        [b],
      ),
    ).rejects.toThrow();
    await expect(
      db.exec("update public.workspaces set plan_key='other'"),
    ).rejects.toThrow();
    await expect(
      db.exec(
        "insert into public.usage_events(workspace_id,feature_key,units) values(gen_random_uuid(),'ai',1)",
      ),
    ).rejects.toThrow();
    await expect(
      db.exec("select public.create_workspace('Broken','broken','','A')"),
    ).rejects.toThrow();
    expect(
      (await rpc("select * from public.workspaces where slug='broken'")).length,
    ).toBe(0);
    await asUser(b);
    expect((await rpc("select * from public.projects")).length).toBe(0);
    await expect(
      db.query("select public.create_project($1,'Attack','attack','')", [aw]),
    ).rejects.toThrow(/Access denied/);
    const bw = (
      await rpc<{ id: string }>(
        "select public.create_workspace('Beta','beta','Beta project','B') as id",
      )
    )[0].id;
    await expect(
      db.query(
        "select public.add_knowledge($1,$2,'Cross tenant','note','secret')",
        [bw, ap],
      ),
    ).rejects.toThrow();
    await db.exec("reset role");
    await db.query(
      "insert into public.workspace_memberships(workspace_id,user_id,role) values($1,$2,'viewer')",
      [aw, v],
    );
    await asUser(v);
    expect((await rpc("select * from public.projects")).length).toBe(1);
    await expect(
      db.query(
        "select public.create_project($1,'Viewer write','viewer-write','')",
        [aw],
      ),
    ).rejects.toThrow(/Access denied/);
    await expect(
      db.query("select public.rename_workspace($1,'Hijacked')", [aw]),
    ).rejects.toThrow(/Access denied/);
    await asUser(a);
    await db.query("select public.create_project($1,'Second','second','')", [
      aw,
    ]);
    await db.query("select public.create_project($1,'Third','third','')", [aw]);
    await expect(
      db.query("select public.create_project($1,'Fourth','fourth','')", [aw]),
    ).rejects.toThrow(/limit reached/);
    await expect(
      db.query("select public.invite_member($1,'b@example.invalid','owner')", [
        aw,
      ]),
    ).rejects.toThrow(/Invalid role/);
    const invitation = (
      await rpc<{ id: string }>(
        "select public.invite_member($1,'b@example.invalid','member') as id",
        [aw],
      )
    )[0].id;
    await asUser(v);
    await expect(
      db.query("select public.accept_invitation($1)", [invitation]),
    ).rejects.toThrow(/unavailable/);
    await asUser(b);
    await db.query("select public.accept_invitation($1)", [invitation]);
    expect((await rpc("select * from public.workspaces")).length).toBe(2);
    await asUser(outsider);
    expect((await rpc("select * from public.workspaces")).length).toBe(0);
    await expect(
      db.exec(
        "select public.create_workspace('No access','no-access','No project','X')",
      ),
    ).rejects.toThrow(/Access denied/);
    await db.exec(
      "reset role; update private.early_access set enabled=false where email='a@example.invalid'",
    );
    await asUser(a);
    expect((await rpc("select * from public.projects")).length).toBe(0);
    await db.exec("reset role; set role anon");
    await expect(db.exec("select * from public.workspaces")).rejects.toThrow();
    await expect(db.exec("select public.has_early_access()")).rejects.toThrow();
  } finally {
    await db.close();
  }
});

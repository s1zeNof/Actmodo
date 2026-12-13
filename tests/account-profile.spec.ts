import { test, expect } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import {
  emailChangeSchema,
  passwordChangeSchema,
  profileUpdateSchema,
  usernameSchema,
} from "../lib/application/profile-validation";
import { normalizeAvatar } from "../lib/application/logo-image";
import { userAvatarUrl } from "../lib/application/logo-url";

test("profile validation enforces username format, reserved words, timezone and password rules", () => {
  expect(usernameSchema.parse("  Alex_Builder  ")).toBe("alex_builder");
  expect(usernameSchema.parse("")).toBe("");
  expect(usernameSchema.safeParse("ab").success).toBe(false);
  expect(usernameSchema.safeParse("admin").success).toBe(false);
  expect(usernameSchema.safeParse("actmodo").success).toBe(false);
  expect(usernameSchema.safeParse("bad name!").success).toBe(false);

  const valid = profileUpdateSchema.safeParse({
    displayName: "Alex",
    username: "alex_builder",
    bio: "Building Web3 products",
    language: "uk",
    timezone: "Europe/Kyiv",
  });
  expect(valid.success).toBe(true);

  expect(
    profileUpdateSchema.safeParse({
      displayName: "Alex",
      username: "alex_builder",
      bio: "",
      language: "pl",
      timezone: "Europe/Warsaw",
    }).success,
  ).toBe(true);

  // Russian is explicitly excluded
  expect(
    profileUpdateSchema.safeParse({
      displayName: "Alex",
      username: "alex_builder",
      bio: "",
      language: "ru",
      timezone: "UTC",
    }).success,
  ).toBe(false);

  expect(
    profileUpdateSchema.safeParse({
      displayName: "Alex",
      username: "alex_builder",
      bio: "",
      language: "en",
      timezone: "Mars/Olympus",
    }).success,
  ).toBe(false);

  expect(emailChangeSchema.safeParse({ email: "owner@actmodo.xyz" }).success).toBe(true);
  expect(emailChangeSchema.safeParse({ email: "not-an-email" }).success).toBe(false);

  expect(
    passwordChangeSchema.safeParse({
      password: "short",
      confirmPassword: "short",
    }).success,
  ).toBe(false);
  expect(
    passwordChangeSchema.safeParse({
      password: "strong-password-123",
      confirmPassword: "different-password",
    }).success,
  ).toBe(false);
  expect(
    passwordChangeSchema.safeParse({
      password: "strong-password-123",
      confirmPassword: "strong-password-123",
    }).success,
  ).toBe(true);
});

test("normalizeAvatar compresses images to lightweight 256x256 WebP and userAvatarUrl validates paths", async () => {
  const png = await sharp({
    create: { width: 800, height: 600, channels: 3, background: { r: 198, g: 244, b: 50 } },
  })
    .png()
    .toBuffer();
  const webp = await normalizeAvatar(
    new File([new Uint8Array(png)], "avatar.png", { type: "image/png" }),
  );
  const meta = await sharp(webp).metadata();
  expect(meta.format).toBe("webp");
  expect(meta.width).toBe(256);
  expect(meta.height).toBe(256);
  expect(webp.byteLength).toBeLessThan(150 * 1024);

  await expect(
    normalizeAvatar(
      new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "x.svg", {
        type: "image/svg+xml",
      }),
    ),
  ).rejects.toThrow(/PNG, JPEG or WebP/);

  const uid = "10000000-0000-0000-0000-000000000001";
  const fid = "20000000-0000-0000-0000-000000000002";
  expect(userAvatarUrl(`${uid}/${fid}.webp`, "https://example.supabase.co")).toBe(
    `https://example.supabase.co/storage/v1/object/public/user-avatars/${uid}/${fid}.webp`,
  );
  expect(userAvatarUrl("../etc/passwd", "https://example.supabase.co")).toBeNull();
});

test("Migration 17 enforces profile isolation, unique usernames, avatar scoping and blocks privilege escalation", async () => {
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

    // User A updates own profile
    await asUser(userA);
    await db.query(
      "select public.update_my_profile($1,$2,$3,$4,$5)",
      ["Alice", "alice_web3", "Testing Web3 products", "uk", "Europe/Kyiv"],
    );
    const aProfile = await db.query<{
      display_name: string;
      username: string;
      bio: string;
      language: string;
      timezone: string;
      profile_visibility: string;
    }>("select display_name,username,bio,language,timezone,profile_visibility from public.profiles");
    expect(aProfile.rows).toHaveLength(1);
    expect(aProfile.rows[0]).toMatchObject({
      display_name: "Alice",
      username: "alice_web3",
      bio: "Testing Web3 products",
      language: "uk",
      timezone: "Europe/Kyiv",
      profile_visibility: "private",
    });

    // User B cannot see User A's profile (RLS isolation) and cannot claim User A's username
    await asUser(userB);
    const bRead = await db.query("select * from public.profiles");
    expect(bRead.rows).toHaveLength(0);

    await expect(
      db.query("select public.update_my_profile($1,$2,$3,$4,$5)", [
        "Bob",
        "ALICE_WEB3",
        "",
        "en",
        "UTC",
      ]),
    ).rejects.toThrow(/already taken/i);

    // Direct UPDATE on public.profiles and privileged tables is denied
    await expect(
      db.query("update public.profiles set display_name = 'Hacked'"),
    ).rejects.toThrow();
    await expect(
      db.query("insert into private.platform_admins(user_id) values($1)", [userB]),
    ).rejects.toThrow();

    // Avatar scoping: User A can upload/set own avatar; User B cannot touch User A's folder
    await asUser(userA);
    const avatarPath = `${userA}/30000000-0000-0000-0000-000000000003.webp`;
    await db.query(
      "insert into storage.objects(bucket_id, name) values('user-avatars', $1)",
      [avatarPath],
    );
    await db.query("select public.set_my_avatar($1)", [avatarPath]);
    const withAvatar = await db.query<{ avatar_path: string | null }>(
      "select avatar_path from public.profiles where id = $1",
      [userA],
    );
    expect(withAvatar.rows[0]?.avatar_path).toBe(avatarPath);

    await asUser(userB);
    await expect(
      db.query(
        "insert into storage.objects(bucket_id, name) values('user-avatars', $1)",
        [`${userA}/40000000-0000-0000-0000-000000000004.webp`],
      ),
    ).rejects.toThrow();
    await expect(
      db.query("select public.set_my_avatar($1)", [avatarPath]),
    ).rejects.toThrow(/Invalid profile avatar/);

    // User A can remove own avatar
    await asUser(userA);
    await db.query("select public.set_my_avatar(null)");
    const cleared = await db.query<{ avatar_path: string | null }>(
      "select avatar_path from public.profiles where id = $1",
      [userA],
    );
    expect(cleared.rows[0]?.avatar_path).toBeNull();

    // Readiness check reports schema_version 17 and new flags
    const readiness = await db.query<{ mvp_readiness: Record<string, unknown> }>(
      "select public.mvp_readiness()",
    );
    expect(readiness.rows[0]?.mvp_readiness).toMatchObject({
      schema_version: 17,
      user_avatars_bucket: true,
      profile_username_column: true,
      rls_enabled: true,
    });
  } finally {
    await db.close();
  }
});

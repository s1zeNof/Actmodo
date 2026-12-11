// Read-only: no sign-in, users, test contacts or campaign submissions are created.
require("@next/env").loadEnvConfig(process.cwd());
const checks = [];
const add = (name, ok, detail) => checks.push({ name, ok, detail });
(async () => {
  const origin = new URL(process.env.SITE_URL || "https://www.actmodo.com")
    .origin;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  let publishable = Boolean(key?.startsWith("sb_publishable_"));
  if (key && !publishable && !key.startsWith("sb_secret_")) {
    try {
      publishable =
        JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString())
          .role === "anon";
    } catch {
      /* Reject unrecognized credentials. */
    }
  }
  add(
    "Local Supabase configuration",
    Boolean(url && publishable),
    "Server-only URL and publishable key must be configured.",
  );
  if (url && key && publishable) {
    const response = await fetch(`${url}/rest/v1/rpc/mvp_readiness`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: AbortSignal.timeout(10000),
    });
    let data;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    add(
      "Database release schema",
      response.ok &&
        data?.schema_version >= 10 &&
        data?.campaign_operations &&
        data?.audience_insights &&
        data?.platform_admin_pipeline &&
        data?.ai_draft_pipeline &&
        data?.campaign_snapshots &&
        data?.participation_guards &&
        data?.rls_enabled,
      "Apply all outstanding migrations in filename order, including 202612110006_campaign_operations.sql.",
    );
    add(
      "Logo bucket verification",
      response.ok && data?.logo_bucket === true,
      "Could not verify the bucket. Apply outstanding release migrations, then rerun this check.",
    );
  }
  if (!process.argv.includes("--campaign-only")) {
    const provider = process.env.AI_PROVIDER;
    const model = process.env.AI_MODEL || "";
    const providerKey =
      provider === "gemini"
        ? process.env.GEMINI_API_KEY
        : provider === "openai"
          ? process.env.OPENAI_API_KEY
          : provider === "openrouter"
            ? process.env.OPENROUTER_API_KEY
            : "";
    add(
      "AI configuration (local; no provider call)",
      process.env.AI_CAMPAIGN_ENABLED === "true" &&
        process.env.AI_CONTEXT_SHARING_APPROVED === "true" &&
        (provider === "openrouter"
          ? /^[a-z0-9][a-z0-9_-]{0,79}\/[a-z0-9][a-z0-9._-]{0,119}:free$/.test(
              model,
            ) && !model.startsWith("openrouter/")
          : /^[a-zA-Z0-9._-]{1,80}$/.test(model)) &&
        Boolean(providerKey),
      "The original MVP includes AI generation. Agree on provider/data sharing/budget before enabling it; use --campaign-only for a clearly labeled manual pilot check.",
    );
  }
  for (const path of ["/", "/app/login"]) {
    const response = await fetch(origin + path, {
      signal: AbortSignal.timeout(15000),
    });
    const html = await response.text();
    add(
      `Production ${path}`,
      response.ok &&
        !html.includes("Application error: a server-side exception"),
      `HTTP ${response.status}`,
    );
    if (path === "/app/login") {
      add(
        "Production application configuration",
        response.ok &&
          html.includes("Continue with Google") &&
          html.includes("Continue with Discord") &&
          html.includes('name="email"'),
        "In Vercel Production configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_ACCESS_MODE=invite-only, then redeploy after the database is ready.",
      );
      add(
        "Private app indexing protection",
        response.headers.get("x-robots-tag")?.includes("noindex"),
        "Private application must remain noindex.",
      );
    }
  }
  for (const check of checks)
    console.log(
      `${check.ok ? "PASS" : "ACTION REQUIRED"}: ${check.name}${check.ok ? "" : ` — ${check.detail}`}`,
    );
  console.log(
    "Read-only checks do not prove OAuth consent, email delivery, membership or participant persistence. Run the owner acceptance flow before admitting testers.",
  );
  if (checks.some((check) => !check.ok)) process.exitCode = 1;
})().catch((error) => {
  console.error(
    `Read-only readiness check failed: ${error.name}. Check connectivity and configuration; no secrets are printed.`,
  );
  process.exitCode = 1;
});

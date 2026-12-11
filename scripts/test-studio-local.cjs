// Isolated browser test harness: all authentication traffic goes to a local fixture.
// Test-only child environment, no .env changes, no real API keys, no external accounts.
const { spawn } = require("node:child_process");
const net = require("node:net");
const processes = [];
const run = (file, args = [], env = process.env) => {
  const child = spawn(process.execPath, [file, ...args], {
    stdio: "inherit",
    env,
  });
  processes.push(child);
  return child;
};
async function ready(url) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(500) });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw Error("Local studio test server did not start");
}
async function freePort(port) {
  await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(port, "127.0.0.1", () => probe.close(resolve));
  });
}
(async () => {
  try {
    if (process.env.VERCEL)
      throw Error("Studio browser fixtures must run locally, not on Vercel.");
    await freePort(3110);
    await freePort(3111);
    run("tests/fixtures/studio-server.cjs");
    await ready("http://127.0.0.1:3111");
    run(
      require.resolve("next/dist/bin/next"),
      ["start", "--hostname", "127.0.0.1", "--port", "3110"],
      {
        ...process.env,
        SUPABASE_URL: "http://127.0.0.1:3111",
        SUPABASE_PUBLISHABLE_KEY: [
          "sb",
          "publishable",
          "local",
          "browser",
          "fixture",
        ].join("_"),
        APP_ACCESS_MODE: "invite-only",
        APP_AUTH_ORIGIN: "http://127.0.0.1:3110",
        ANALYTICS_ENABLED: "true",
        AI_CAMPAIGN_ENABLED: "true",
        AI_CONTEXT_SHARING_APPROVED: "true",
        AI_PROVIDER: "openrouter",
        AI_MODEL: "meta/synthetic-model:free",
        TZ: "UTC",
        OPENROUTER_API_KEY: "synthetic-openrouter-key-no-real-credentials",
        NODE_OPTIONS: `--require ${JSON.stringify(require("node:path").resolve("tests/fixtures/ai-fetch.cjs"))}`,
      },
    );
    await ready("http://127.0.0.1:3110/app/login");
    const check = run("scripts/studio-smoke.cjs");
    const code = await new Promise((resolve) => check.on("exit", resolve));
    if (code !== 0) throw Error("Studio browser checks failed");
  } finally {
    processes.forEach((child) => {
      if (child.exitCode === null) child.kill();
    });
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

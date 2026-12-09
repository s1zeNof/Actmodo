// Local read-only preview only. Does not enable Early Access or bypass authentication.
const { spawn } = require("node:child_process");
const child = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    process.env.PORT || "3000",
  ],
  { stdio: "inherit", env: { ...process.env, APP_PREVIEW_ENABLED: "true" } },
);
child.on("exit", (code) => process.exit(code ?? 1));

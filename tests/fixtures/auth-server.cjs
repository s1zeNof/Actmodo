// Local-only auth boundary for browser tests. Never use as an application backend.
const http = require("node:http");
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1:3109");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET" && url.pathname === "/auth/v1/authorize") {
      res.setHeader("Content-Type", "text/html");
      res.end("<h1>Local OAuth test boundary</h1>");
      return;
    }
    if (req.method === "POST" && url.pathname === "/auth/v1/otp") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        res.writeHead(400);
        res.end("{}");
        return;
      }
      res.setHeader("Content-Type", "application/json");
      if (
        body.create_user !== false ||
        body.email !== "browser-auth@example.invalid"
      ) {
        res.writeHead(400);
        res.end('{"msg":"Only the synthetic test request is accepted"}');
        return;
      }
      setTimeout(() => {
        res.end("{}");
      }, 300);
      return;
    }
    res.setHeader("Content-Type", "application/json");
    res.writeHead(401);
    res.end('{"msg":"No session in local test fixture"}');
  })
  .listen(3109, "127.0.0.1", () =>
    console.log(
      "Local auth test fixture listening on 127.0.0.1:3109; no real users or emails.",
    ),
  );

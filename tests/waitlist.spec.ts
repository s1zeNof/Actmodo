import { test, expect } from "@playwright/test";
import { handleWaitlist } from "../lib/waitlist";
import { publicUrl } from "../lib/site";
function request(
  body: unknown = { email: " Test@Example.com ", consent: "on" },
  headers: Record<string, string> = {},
) {
  return new Request("https://actmodo.xyz/api/waitlist", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
function dependencies(status = 201) {
  const calls: { url: string; init?: RequestInit }[] = [];
  return {
    calls,
    apiKey: "test-only-not-a-real-key",
    listId: "42",
    fetch: (async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(null, { status });
    }) as typeof fetch,
  };
}
test("persists to Brevo with consent and normalized email", async () => {
  const deps = dependencies();
  const response = await handleWaitlist(request(), deps);
  expect(response.status).toBe(201);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(deps.calls).toHaveLength(1);
  expect(deps.calls[0].url).toBe("https://api.brevo.com/v3/contacts");
  const data = JSON.parse(String(deps.calls[0].init?.body));
  expect(data.email).toBe("test@example.com");
  expect(data.listIds).toEqual([42]);
  expect(data.updateEnabled).toBe(true);
  expect(data.attributes.ACTMODO_CONSENT).toBe(true);
  expect(data.attributes.ACTMODO_CONSENT_AT).toMatch(/^\d{4}-/);
  expect(data.attributes.ACTMODO_CONSENT_VERSION).toBe("early-access-v1");
  expect(data.attributes.ACTMODO_SOURCE).toBe(publicUrl("/#waitlist"));
  expect(data).not.toHaveProperty("emailBlacklisted");
  expect(await response.text()).not.toContain(deps.apiKey);
});
test("accepts existing-contact upsert", async () => {
  expect((await handleWaitlist(request(), dependencies(204))).status).toBe(201);
});
for (const status of [400, 401, 429, 500])
  test(`provider ${status} never becomes false success`, async () => {
    const response = await handleWaitlist(request(), dependencies(status));
    expect(response.status).toBe(503);
    expect(await response.text()).toContain("hello@actmodo.xyz");
  });
test("network errors are safe", async () => {
  const deps = dependencies();
  deps.fetch = async () => {
    throw new Error("private provider details");
  };
  const response = await handleWaitlist(request(), deps);
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private provider");
});
for (const config of [
  { apiKey: undefined },
  { listId: undefined },
  { listId: "0" },
  { listId: "NaN" },
  { listId: "1.5" },
])
  test(`invalid configuration ${Object.keys(config)} ${JSON.stringify(config)}`, async () => {
    const deps = { ...dependencies(), ...config };
    expect((await handleWaitlist(request(), deps)).status).toBe(503);
    expect(deps.calls).toHaveLength(0);
  });
for (const body of [
  null,
  [],
  { email: "bad", consent: "on" },
  { email: "a@example.com" },
  { email: "a@example.com", consent: true },
])
  test(`invalid input ${JSON.stringify(body)}`, async () => {
    const deps = dependencies();
    expect((await handleWaitlist(request(body), deps)).status).toBe(400);
    expect(deps.calls).toHaveLength(0);
  });
test("honeypot never reaches Brevo", async () => {
  const deps = dependencies();
  expect(
    (await handleWaitlist(request({ website: "spam" }), deps)).status,
  ).toBe(200);
  expect(deps.calls).toHaveLength(0);
});
test("rejects cross-origin and non-JSON", async () => {
  const deps = dependencies();
  expect(
    (
      await handleWaitlist(
        request({}, { origin: "https://other.example" }),
        deps,
      )
    ).status,
  ).toBe(403);
  expect(
    (await handleWaitlist(request({}, { "content-type": "text/plain" }), deps))
      .status,
  ).toBe(415);
  expect(deps.calls).toHaveLength(0);
});
test("bounds actual bytes without Content-Length", async () => {
  const deps = dependencies();
  expect(
    (await handleWaitlist(request({ email: "x".repeat(5000) }), deps)).status,
  ).toBe(413);
  expect(deps.calls).toHaveLength(0);
});
test("rejects malformed JSON", async () => {
  const req = new Request("https://actmodo.xyz/api/waitlist", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });
  expect((await handleWaitlist(req, dependencies())).status).toBe(400);
});

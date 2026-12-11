import { test, expect } from "@playwright/test";
import { readWaitlist } from "../lib/admin/waitlist-reader";
test("waitlist reads only the configured list, without caching or unrelated contact fields", async () => {
  const result = await readWaitlist(2, {
    apiKey: "synthetic",
    listId: "12",
    fetch: async (url, options) => {
      expect(String(url)).toBe(
        "https://api.brevo.com/v3/contacts/lists/12/contacts?limit=20&offset=20&sort=desc",
      );
      expect(options?.cache).toBe("no-store");
      expect(options?.method).toBeUndefined();
      return Response.json({
        count: 21,
        contacts: [
          {
            email: "synthetic@example.invalid",
            createdAt: "2026-12-11T12:00:00Z",
            attributes: { PRIVATE: "excluded" },
            smsBlacklisted: false,
          },
        ],
      });
    },
  });
  expect(result.data?.contacts).toEqual([
    { email: "synthetic@example.invalid", createdAt: "2026-12-11T12:00:00Z" },
  ]);
});
test("waitlist fails safely for missing setup, provider denial, malformed data and outages", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return Response.json({});
  };
  expect(
    (await readWaitlist(1, { listId: "1", fetch: fetcher })).error,
  ).toBeTruthy();
  expect(calls).toBe(0);
  for (const fetch of [
    async () => new Response("secret body", { status: 403 }),
    fetcher,
    async () => {
      throw Error("secret");
    },
  ]) {
    const result = await readWaitlist(1, {
      apiKey: "synthetic",
      listId: "1",
      fetch,
    });
    expect(result.error).toBeTruthy();
    expect(JSON.stringify(result)).not.toContain("secret");
  }
});

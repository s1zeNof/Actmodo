import { test, expect } from "@playwright/test";
import { getCampaignProvider } from "../lib/ai/provider";
import { aiConfiguration } from "../lib/ai/http-provider";
const draft = {
  title: "A useful campaign",
  description: "Help testers complete the product flow and report findings.",
  tasks: [
    {
      kind: "test",
      title: "Try the core flow",
      instruction: "Complete the product flow and record what happened.",
      required: true,
    },
  ],
};
const configured = (provider = "openai") => ({
  AI_CAMPAIGN_ENABLED: "true",
  AI_CONTEXT_SHARING_APPROVED: "true",
  AI_PROVIDER: provider,
  AI_MODEL: "synthetic-model",
  OPENAI_API_KEY: "synthetic-openai-key",
  GEMINI_API_KEY: "synthetic-gemini-key",
});
const brief = {
  projectId: "10000000-0000-4000-8000-000000000001",
  goal: "Collect useful feedback",
  context: ["Synthetic project context"],
};
test("AI requires explicit provider, context-sharing approval, model and valid server credentials", () => {
  for (const patch of [
    { AI_CAMPAIGN_ENABLED: "" },
    { AI_CONTEXT_SHARING_APPROVED: "" },
    { AI_MODEL: "" },
    { AI_MODEL: "../../other-host" },
    { AI_PROVIDER: "unknown" },
    { OPENAI_API_KEY: "bad\nheader" },
  ])
    expect(() => getCampaignProvider({ ...configured(), ...patch })).toThrow(
      /not enabled/,
    );
  expect(aiConfiguration({}).enabled).toBe(false);
});
for (const provider of ["openai", "gemini"])
  test(`${provider} adapter uses fixed host, bounded structured output and server-only headers`, async () => {
    let captured: { url: string; init?: RequestInit } | undefined;
    const transport = (async (url, init) => {
      captured = { url: String(url), init };
      return Response.json(
        provider === "openai"
          ? {
              status: "completed",
              output: [
                {
                  type: "message",
                  content: [
                    { type: "output_text", text: JSON.stringify(draft) },
                  ],
                },
              ],
            }
          : {
              candidates: [
                {
                  finishReason: "STOP",
                  content: { parts: [{ text: JSON.stringify(draft) }] },
                },
              ],
            },
      );
    }) as typeof fetch;
    const output = await getCampaignProvider(
      configured(provider),
      transport,
    ).generateDraft(
      { ...brief, context: Array(20).fill("x".repeat(10000)) },
      new AbortController().signal,
    );
    expect(output).toEqual(draft);
    expect(captured!.url).toBe(
      provider === "openai"
        ? "https://api.openai.com/v1/responses"
        : "https://generativelanguage.googleapis.com/v1beta/models/synthetic-model:generateContent",
    );
    expect(captured!.url).not.toContain("synthetic-openai-key");
    expect(captured!.init!.redirect).toBe("error");
    const body = JSON.parse(String(captured!.init!.body));
    const input =
      provider === "openai" ? body.input : body.contents[0].parts[0].text;
    expect(JSON.parse(input).project_context).toHaveLength(8);
    expect(JSON.parse(input).project_context[0]).toHaveLength(1600);
    expect(
      provider === "openai"
        ? body.max_output_tokens
        : body.generationConfig.maxOutputTokens,
    ).toBe(4096);
    if (provider === "openai") expect(body.store).toBe(false);
  });
test("invalid, refused or incomplete provider output never becomes a draft", async () => {
  for (const response of [
    { status: "incomplete", output: [] },
    {
      status: "completed",
      output: [
        {
          type: "message",
          content: [{ type: "refusal", refusal: "Cannot comply" }],
        },
      ],
    },
    {
      status: "completed",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: JSON.stringify({
                ...draft,
                tasks: [{ ...draft.tasks[0], kind: "execute_shell" }],
              }),
            },
          ],
        },
      ],
    },
  ]) {
    const provider = getCampaignProvider(configured(), (async () =>
      Response.json(response)) as typeof fetch);
    await expect(
      provider.generateDraft(brief, new AbortController().signal),
    ).rejects.toMatchObject({ code: "invalid_output" });
  }
});
test("provider error bodies/secrets are hidden and requests are not retried", async () => {
  let calls = 0;
  const provider = getCampaignProvider(configured(), (async () => {
    calls++;
    return Response.json(
      { error: "synthetic-secret-must-not-leak" },
      { status: 429 },
    );
  }) as typeof fetch);
  await expect(
    provider.generateDraft(brief, new AbortController().signal),
  ).rejects.toMatchObject({
    code: "rate_limited",
    message: "AI request rate_limited.",
  });
  expect(calls).toBe(1);
});
test("oversized provider envelopes are rejected", async () => {
  const provider = getCampaignProvider(
    configured(),
    (async () => new Response("x".repeat(100000))) as typeof fetch,
  );
  await expect(
    provider.generateDraft(brief, new AbortController().signal),
  ).rejects.toMatchObject({ code: "invalid_output" });
});

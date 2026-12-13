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

const routerConfig = () => ({
  ...configured("openrouter"),
  AI_MODEL: "meta/muse-ember-1.1:free",
  OPENROUTER_API_KEY: "synthetic-openrouter-key",
});
const routerOutput = () => ({
  model: routerConfig().AI_MODEL,
  choices: [
    {
      finish_reason: "stop",
      message: { role: "assistant", content: JSON.stringify(draft) },
    },
  ],
});
test("OpenRouter pilot rejects paid models, automatic routers, endpoint injection and missing credentials", () => {
  for (const AI_MODEL of [
    "meta/muse-ember",
    "openrouter/free",
    "openrouter/auto:free",
    "https://evil.test/model:free",
    "meta/../../other:free",
    "meta/model:free:nitro",
    "",
  ]) {
    expect(() => getCampaignProvider({ ...routerConfig(), AI_MODEL })).toThrow(
      /not enabled/,
    );
  }
  expect(() =>
    getCampaignProvider({ ...routerConfig(), OPENROUTER_API_KEY: "" }),
  ).toThrow(/not enabled/);
  expect(() =>
    getCampaignProvider({ ...routerConfig(), AI_CONTEXT_SHARING_APPROVED: "" }),
  ).toThrow(/not enabled/);
});
test("OpenRouter uses a fixed host, free-only pricing, schema and privacy routing without tools or fallback", async () => {
  let calls = 0;
  const provider = getCampaignProvider(
    {
      ...routerConfig(),
      OPENROUTER_BASE_URL: "https://evil.test",
      OPENROUTER_FALLBACK_MODEL: "paid/model",
    },
    async (url, init) => {
      calls++;
      expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
      expect(new Headers(init?.headers).get("authorization")).toBe(
        "Bearer synthetic-openrouter-key",
      );
      expect(init?.redirect).toBe("error");
      expect(init?.cache).toBe("no-store");
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe(routerConfig().AI_MODEL);
      expect(body.provider).toEqual({
        require_parameters: true,
        allow_fallbacks: false,
        data_collection: "deny",
        max_price: { prompt: 0, completion: 0, request: 0 },
      });
      expect(body.response_format.json_schema.strict).toBe(true);
      expect(body.response_format.type).toBe("json_schema");
      expect(body.models).toBeUndefined();
      expect(body.tools).toBeUndefined();
      expect(body.plugins).toBeUndefined();
      expect(body.max_tokens).toBe(4096);
      const input = JSON.parse(body.messages[1].content);
      expect(input.project_context).toHaveLength(8);
      expect(input.project_context[0]).toHaveLength(1600);
      expect(body.messages[1].content).not.toContain(brief.projectId);
      return Response.json(routerOutput());
    },
  );
  expect(
    await provider.generateDraft(
      { ...brief, context: Array(10).fill("x".repeat(2000)) },
      new AbortController().signal,
    ),
  ).toEqual(draft);
  expect(calls).toBe(1);
});
test("OpenRouter uses the optional backup key only after temporary provider failures", async () => {
  const authHeaders: string[] = [];
  let calls = 0;
  const provider = getCampaignProvider(
    {
      ...routerConfig(),
      OPENROUTER_BACKUP_API_KEY: "synthetic-backup-key",
    },
    async (_url, init) => {
      calls++;
      authHeaders.push(new Headers(init?.headers).get("authorization") || "");
      return calls === 1
        ? new Response(null, { status: 503 })
        : Response.json(routerOutput());
    },
  );
  await expect(
    provider.generateDraft(brief, new AbortController().signal),
  ).resolves.toEqual(draft);
  expect(authHeaders).toEqual([
    "Bearer synthetic-openrouter-key",
    "Bearer synthetic-backup-key",
  ]);
});
test("OpenRouter does not fail over after invalid credentials", async () => {
  let calls = 0;
  const provider = getCampaignProvider(
    {
      ...routerConfig(),
      OPENROUTER_BACKUP_API_KEY: "synthetic-backup-key",
    },
    async () => {
      calls++;
      return new Response(null, { status: 401 });
    },
  );
  await expect(
    provider.generateDraft(brief, new AbortController().signal),
  ).rejects.toMatchObject({ code: "unavailable" });
  expect(calls).toBe(1);
});
test("OpenRouter does not use a second account to bypass credit or rate limits", async () => {
  for (const status of [402, 429]) {
    let calls = 0;
    const provider = getCampaignProvider(
      {
        ...routerConfig(),
        OPENROUTER_BACKUP_API_KEY: "synthetic-backup-key",
      },
      async () => {
        calls++;
        return new Response(null, { status });
      },
    );
    await expect(
      provider.generateDraft(brief, new AbortController().signal),
    ).rejects.toMatchObject({
      code: status === 429 ? "rate_limited" : "unavailable",
    });
    expect(calls).toBe(1);
  }
});
test("OpenRouter rejects in-band errors, truncated/refused/tool output, model changes and invalid JSON", async () => {
  const good = routerOutput();
  for (const output of [
    { error: { message: "secret" } },
    { ...good, model: "paid/model" },
    { ...good, choices: [{ ...good.choices[0], finish_reason: "length" }] },
    {
      ...good,
      choices: [
        {
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify(draft),
            refusal: "refused",
          },
        },
      ],
    },
    {
      ...good,
      choices: [
        {
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify(draft),
            tool_calls: [],
          },
        },
      ],
    },
    {
      ...good,
      choices: [
        {
          finish_reason: "stop",
          message: { role: "assistant", content: "not json" },
        },
      ],
    },
    {
      ...good,
      choices: [
        {
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify({ ...draft, tasks: [] }),
          },
        },
      ],
    },
  ]) {
    const provider = getCampaignProvider(routerConfig(), async () =>
      Response.json(output),
    );
    await expect(
      provider.generateDraft(brief, new AbortController().signal),
    ).rejects.toMatchObject({
      code: "invalid_output",
      message: "AI request invalid_output.",
    });
  }
});
test("OpenRouter rate limits are safe, not retried and never trigger another model", async () => {
  let calls = 0;
  const provider = getCampaignProvider(routerConfig(), async () => {
    calls++;
    return Response.json(
      {
        error: {
          message: "secret must not be exposed",
          metadata: {
            limit_source: "upstream_provider_shared_pool",
            retry_after_seconds: 59,
          },
        },
      },
      { status: 429 },
    );
  });
  await expect(
    provider.generateDraft(brief, new AbortController().signal),
  ).rejects.toMatchObject({
    code: "rate_limited",
    message: "AI request rate_limited.",
    rateLimitReason: "provider_capacity",
    retryAfterSeconds: 59,
  });
  expect(calls).toBe(1);
});
test("OpenRouter free-tier rate limits are identified without exposing provider text", async () => {
  const provider = getCampaignProvider(routerConfig(), async () =>
    Response.json(
      {
        error: {
          message: "private provider response text",
          metadata: { limit_source: "openrouter_free_tier_per_minute" },
        },
      },
      { status: 429 },
    ),
  );
  await expect(
    provider.generateDraft(brief, new AbortController().signal),
  ).rejects.toMatchObject({
    code: "rate_limited",
    rateLimitReason: "free_tier",
  });
});
test("OpenRouter non-429 rejections map to safe diagnostic reasons without exposing provider text", async () => {
  for (const [status, unavailableReason] of [
    [401, "auth"],
    [402, "payment"],
    [404, "model_or_params"],
    [502, "upstream"],
  ] as const) {
    const provider = getCampaignProvider(routerConfig(), async () =>
      Response.json(
        { error: { message: "secret-provider-detail" } },
        { status },
      ),
    );
    await expect(
      provider.generateDraft(brief, new AbortController().signal),
    ).rejects.toMatchObject({
      code: "unavailable",
      unavailableReason,
      message: "AI request unavailable.",
    });
  }
});
test("OpenRouter falls back only to explicit :free models on provider_capacity or 5xx, never on paid models or account limits", async () => {
  const seenModels: string[] = [];
  const provider = getCampaignProvider(
    {
      ...routerConfig(),
      AI_FALLBACK_MODELS:
        "openai/gpt-4o, openrouter/auto:free, nvidia/nemotron-3.5-super-vl:free",
    },
    async (_url, init) => {
      const req = JSON.parse(String(init?.body));
      seenModels.push(req.model);
      if (req.model === "meta/muse-ember-1.1:free") {
        return Response.json(
          {
            error: {
              metadata: { limit_source: "upstream_provider_shared_pool" },
            },
          },
          { status: 429 },
        );
      }
      return Response.json({
        model: req.model,
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: JSON.stringify(draft) },
          },
        ],
      });
    },
  );
  const result = await provider.generateDraft(
    brief,
    new AbortController().signal,
  );
  expect(result).toEqual(draft);
  expect(seenModels).toEqual([
    "meta/muse-ember-1.1:free",
    "nvidia/nemotron-3.5-super-vl:free",
  ]);

  // Personal free-tier limit must never switch to a fallback model
  const accountLimitedModels: string[] = [];
  const limitedProvider = getCampaignProvider(
    {
      ...routerConfig(),
      AI_FALLBACK_MODELS: "nvidia/nemotron-3.5-super-vl:free",
    },
    async (_url, init) => {
      accountLimitedModels.push(JSON.parse(String(init?.body)).model);
      return Response.json(
        {
          error: {
            metadata: { limit_source: "openrouter_free_tier_per_minute" },
          },
        },
        { status: 429 },
      );
    },
  );
  await expect(
    limitedProvider.generateDraft(brief, new AbortController().signal),
  ).rejects.toMatchObject({ code: "rate_limited", rateLimitReason: "free_tier" });
  expect(accountLimitedModels).toEqual(["meta/muse-ember-1.1:free"]);
});

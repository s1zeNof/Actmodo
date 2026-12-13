# AI drafting — owner-configured locally; live call unverified

The original MVP includes real AI campaign generation. Deterministic scenario starters do not satisfy that requirement. Gemini/OpenAI/OpenRouter adapters, quota reservation, draft persistence and the private UI are implemented. The owner reports that OpenRouter and local global flags are configured; a real provider request and output quality have not yet been verified. No model is chosen automatically and no real provider calls have been made by the agent.

## Enablement gates

All of these are required:

1. Owner approves the provider, model, project-context sharing and provider-side spending controls. A workspace request allowance is not a monetary billing cap or a guarantee that a free tier applies.
2. Apply `202612110003_ai_draft_requests.sql` after the previous six migrations.
3. Configure server-only environment values:

```env
AI_CAMPAIGN_ENABLED=true
AI_CONTEXT_SHARING_APPROVED=true
AI_PROVIDER=gemini
AI_MODEL=YOUR_APPROVED_STRUCTURED_OUTPUT_MODEL
GEMINI_API_KEY=YOUR_SERVER_ONLY_KEY
```

For OpenAI, use `AI_PROVIDER=openai` and `OPENAI_API_KEY` instead. Never set `NEXT_PUBLIC_` variants, paste keys in chat or commit them. Missing provider credentials, a model ID or explicit approval flags leave AI disabled. Model IDs are operator-selected and must support the adapter's structured-output API; no automatic model fallback is used.

4. Explicitly assign a small AI pilot allowance and enable only the intended workspace feature. The migration does neither. Example operator SQL, **only after approval** and after replacing the workspace placeholder:

```sql
begin;
insert into public.plans(key,project_limit,member_limit,ai_request_limit)
values('ai_pilot',3,5,3) on conflict(key) do nothing;
update public.workspaces set plan_key='ai_pilot'
where id='REPLACE_WITH_APPROVED_WORKSPACE_UUID'::uuid;
insert into public.workspace_features(workspace_id,feature_key,enabled)
values('REPLACE_WITH_APPROVED_WORKSPACE_UUID'::uuid,'ai_campaigns',true)
on conflict(workspace_id,feature_key) do update set enabled=true;
commit;
```

Inspect any existing `ai_pilot` plan before reusing it. Do not increase the shared `early_access` plan globally. Request allowances count all recorded usage units and do not reset monthly in this MVP. Existing used units still count. Revoke the workspace feature or global flag to stop new requests; do not delete usage records to reset accounting.

5. Each generation requires the signed-in writer's explicit context-sharing checkbox. The server checks role and tenant, loads only the selected project, then atomically reserves one approved unit before making a provider call.

## Data and execution boundaries

- Only project name/description and excerpts from up to five saved project knowledge sources are sent. Each context item is capped at 1,600 characters and the provider adapter accepts at most eight items. Participant responses, contact details and other workspaces are not included. Saved URLs are text, not fetched.
- Provider hosts are fixed: Google Generative Language, OpenAI API and OpenRouter API. Users cannot supply arbitrary endpoints, model URLs or keys through the form. Keys remain in server headers.
- Gemini uses its supported `generateContent` interface with JSON schema; OpenAI uses Responses structured outputs with `store:false`. Provider data policies still apply; `store:false` is not a promise of zero provider retention. Review provider terms before sharing private context.
- Requests have a 30-second timeout, a 4,096 output-token setting, a 96 KB response-envelope limit and no automatic retry. Provider refusals, incomplete/malformed output, unknown task kinds and out-of-bound text are rejected with generic errors, without logging raw prompts, outputs or secrets.
- Output is a schema-validated, editable draft of 1–12 tasks. It has no tools, code execution, automatic network fetch, reward distribution or publish capability. Human review and the normal explicit Publish action remain required. Prompt instructions are a guardrail, not a content-safety guarantee.

## Request accounting

`begin_campaign_generation` locks the workspace, checks writer membership/project scope/feature/campaign cap and atomically reserves a unit. The request UUID is bound to creator, workspace and project. Duplicate requests do not reserve twice or trigger another provider call. Completed requests return their existing campaign; failed/in-progress attempts require an explicit new attempt.

`complete_campaign_generation` accepts only the creator's active reservation, creates the campaign transactionally and labels the source `ai`. `fail_campaign_generation` marks a reserved attempt failed. Failed attempts release their linked reservation through migration 16 when fail_campaign_generation executes. Ambiguous network/save outcomes require request-state reconciliation before assuming a refund. Reservations expire for completion after two minutes. No automatic quota refunds, retry worker or paid billing integration is implemented.

## Verification and remaining launch work

Provider tests use an injected synthetic fetch. The production-browser fixture uses a child-process-only fetch interceptor that redirects the fixed provider host to loopback and blocks other external fetches. It tests consent, generation and saved draft editing without real credentials or external AI calls. The interceptor is loaded only by the test harness, never the application.

After approval/configuration, perform one intentionally chosen request with an owner-controlled project, verify the result/usage and review the provider account's actual billing. This real-provider acceptance has not been performed.

API references checked during implementation: [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Gemini supported generateContent compatibility](https://aistudio.google.com/docs/interactions-overview), [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

## OpenRouter free-only pilot (owner-configured locally; no live call verified)

The owner added an OpenRouter key directly to ignored local `.env.local` and enabled local OpenRouter/global context-sharing flags. Never print or inspect the secret value. No live model call or workspace quota change has been made by the agent. Vercel AI environment status must be verified separately. Existing Gemini/OpenAI integrations remain available.

When ready, set the following server-only configuration in .env.local or Vercel Production. Add the actual key directly in those settings, never in chat or Git:

```env
AI_PROVIDER=openrouter
AI_MODEL=meta/muse-ember-1.1:free
OPENROUTER_API_KEY=YOUR_SERVER_ONLY_KEY
# Optional: a separately managed account key for limited failover
OPENROUTER_BACKUP_API_KEY=
AI_CAMPAIGN_ENABLED=true
AI_CONTEXT_SHARING_APPROVED=true
```

The local environment is owner-configured for this example; copy the values into Vercel only when ready to enable the hosted pilot. An approved workspace ai_campaigns feature and a nonzero plan allowance are still necessary; see the operator steps above. Apply `202612110003_ai_draft_requests.sql` in filename order if it is not already installed. Redeploy Vercel after updating variables. The current candidate's actual availability, privacy compatibility, latency, quality and structured-output behavior must be checked using one intentionally chosen public/synthetic project first. Candidate selection is not a quality endorsement or zero-retention guarantee.

The adapter sends a non-streamed POST to https://openrouter.ai/api/v1/chat/completions, with explicit JSON schema, require_parameters=true, allow_fallbacks=false, data_collection=deny and max_price prompt/completion/request all zero. Only an explicit vendor/model:free identifier is accepted. Paid model IDs, automatic OpenRouter routers and endpoint override inputs are not supported. There is no OPENROUTER_BASE_URL or OPENROUTER_FALLBACK_MODEL configuration. If no matching privacy/JSON/free endpoint is available, fail closed; do not loosen filters silently. Because provider fallback is explicitly disabled, an upstream capacity 429 fails the single attempt even when another eligible endpoint may exist.

An optional `OPENROUTER_BACKUP_API_KEY` can hold a second account's server-side key. The same selected free model and zero-price/provider privacy restrictions apply to both keys. The backup is tried only after a primary 5xx or transport failure. HTTP 402 credit limits, 429 rate limits, invalid credentials/output, aborts and timeouts do not trigger a second request; this prevents using a second account to bypass provider limits. This is operational failover, not extra model capacity: each account has its own limits and billing, and each workspace draft attempt still reserves one Actmodo usage unit. Do not share either key in chat or source control. For most early testing, one narrowly capped key is simpler; keep the second unused until the primary's availability limits are understood.

Only one complete assistant response from the requested model is accepted. Refusal, tool calls, truncation, in-band error and invalid output are rejected; the shared bounds, timeout and local schema validation apply. No tools, search plugins, retries, alternate models, auto publication or participant data sharing. Free API rate limits and workspace attempt quotas are different: a failed attempt still consumes the reserved workspace unit, as with other adapters. For HTTP 429 responses, the UI now distinguishes known OpenRouter free-tier limits from upstream provider capacity using only normalized `limit_source` and retry timing metadata; raw provider error text is neither displayed nor logged. Unknown 429 causes direct users to check provider Logs before spending another workspace unit.

OpenRouter model inference may involve another provider. Review the account privacy settings and the selected endpoint's terms before transmitting confidential context. The data_collection filter narrows routing according to provider policy metadata; it does not independently prove retention behavior.

Verification uses synthetic injected responses and a loopback browser interceptor; the studio fixture exercises OpenRouter generation through the real Next action and saved-draft flow without calling OpenRouter. Tests cover fixed-host/key handling, free-only model validation, zero-price/privacy/schema routing, temporary-server-failure backup failover, no failover on invalid credentials or account rate/credit limits, refusal/truncation/model mismatch/error rejection. A populated key alone is not proof of a working live integration.

References: [structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs), [provider routing](https://openrouter.ai/docs/guides/routing/provider-selection).

## Current accounting and limits ? 13 December 2026

Migration 16 links requests to usage events and releases the linked unit when fail_campaign_generation marks a reserved request failed. Successful requests consume one unit. Confirm the latest hosted migration before promising refunds. Earlier failed-attempt charging notes are historical. Goal input is now bounded at 2,000 characters, with up to 25 campaign tasks. Refine with AI is pending and has no implemented billing flow yet.

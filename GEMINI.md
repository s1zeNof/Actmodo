# Actmodo — Gemini handoff context

For a complete compact brief usable by any agent, read `docs/AGENT-HANDOFF.md` first, then this Gemini-specific operational history. The prioritized engineering plan is `docs/roadmap.md`.

**Updated:** 12 December 2026 (Europe/Kyiv)

Read this file first when continuing Actmodo work with Gemini. Then read `AGENTS.md`, `docs/agents/README.md`, the current `docs/agents/STATUS.md`, and the feature-specific docs listed there. Do not treat old status entries as newer than the latest dated entries in this file and STATUS.

## Product and owner decisions

- Actmodo is an AI operating workspace for Web3 product/community teams. Brand framework: **ACT — Activate. Create. Transform.** Main line: **Don't wait. Just ACT.**
- The public landing page and brand identity are approved. Do not redesign its colors, logo, typography, animation, or header behavior without a direct request.
- Active public domain is `https://www.actmodo.com`; contact and business email remains `hello@actmodo.xyz`.
- Stack: Next.js App Router, React, TypeScript, Supabase Auth/Postgres, Vercel, Brevo waitlist. The repository is `https://github.com/s1zeNof/Actmodo`, branch `main`, working directory `D:\My IT Projects\Actmodo`.
- Access is private Early Access/invite-only. Never enable public registration by inference.
- The product owner is now testing the local application and asks for clear, practical explanations. Explain technical requirements in plain Ukrainian when replying to the owner; this context file is English for portability.

## Current application scope

- Workspace sidebar includes Overview, Projects, Campaigns, Audience, Insights, Knowledge, Team, Settings.
- Page-by-page actual behavior and limitations: `docs/application-guide.uk.md` and `docs/application-guide.en.md`.
- Planned, inactive sidebar modules: Testnet Lab, Learning flows, Growth Intelligence, AI agents, Integrations. Never present these as implemented.
- Platform administration lives at `/app/admin` for separately granted platform-admin accounts; Brevo waitlist viewer at `/app/admin/waitlist`.
- Public campaign routes are `/p/<workspaceSlug>/<campaignSlug>`.
- Keep tenant authorization, workspace roles, consent, idempotency, campaign snapshot, and database-boundary logic intact.

## AI / OpenRouter status as of Dec 12

- The owner reports the OpenRouter API key was added to local `.env.local`. The actual value is a secret: do not read, print, quote, copy into logs, docs, or Git. `.env.local` is ignored by Git.
- Local config uses `AI_PROVIDER=openrouter`, `AI_MODEL=meta/muse-ember-1.1:free`, and global flags `AI_CAMPAIGN_ENABLED=true`, `AI_CONTEXT_SHARING_APPROVED=true`. Backup key remains optional/blank unless the owner configures one.
- Gemini/OpenAI API keys may remain blank; they are only needed if selecting those providers. `ANALYTICS_ENABLED` is separate and should remain off until tag/privacy review.
- AI generation still requires all three gates: global env configuration, workspace feature `ai_campaigns=true`, and an assigned plan with `ai_request_limit > 0`. Current local Campaigns page showed the disabled notice; because the env values are configured, check the workspace feature and plan in `/app/admin` → Workspaces first.
- Real generation requires migration `supabase/migrations/202612110003_ai_draft_requests.sql`, after all earlier SQL migrations in filename order. Whether it has been applied to hosted Supabase is unknown; never claim it has.
- One real generation contacts OpenRouter, sends Project name/description and excerpts from up to five saved Knowledge sources, creates a saved editable campaign draft, and consumes one workspace unit even on failure. Participant responses are not sent. Use a synthetic/public test project and make sure the owner intends the provider request before clicking.
- OpenRouter accepts explicit free model IDs only, fixed endpoint, strict JSON schema, `allow_fallbacks=false`, `data_collection=deny`, and maximum price zero. Optional backup credential is used only for 5xx or network failures, never for 402/429, so it cannot bypass spending/rate limits. It does not add guaranteed capacity.
- No live provider request was made by Codex. Synthetic tests passed. Latest commits: `81afb8b` (backup key), `f5f0617` (respect account limits), `ef9bdde` (show OpenRouter label). Local branch may have subsequent uncommitted updates; always check `git status`.

## Owner's current issue / next action

The owner sees “AI campaign draft is not enabled for this workspace yet” on local Campaigns even though the global OpenRouter environment is configured. The server page displays this notice when the global AI adapter is disabled **or** the selected workspace lacks the AI feature **or** its plan has zero AI units. A recent UX improvement now explains those conditions. In `/app/admin` → Workspaces, choose a plan whose displayed AI units are above zero, set Workspace AI feature to Enabled, tick the confirmation box and apply. This updates the connected Supabase database. If the page remains disabled afterward, restart `npm run dev`, verify the correct workspace ID, inspect its plan/feature in the admin page, and check that all required SQL migrations were applied.

For local run: `npm run dev`, then `http://127.0.0.1:3000/app`. Do not use `/app/preview` for AI; it is read-only. Local code can still write to hosted Supabase depending on `.env.local`'s `SUPABASE_URL`; treat local actions as potentially production-backed unless confirmed otherwise.

## Security, docs, and delivery rules

- Never ask the owner to paste API keys/passwords into chat. Tell them to enter secrets directly in ignored `.env.local` and Vercel Environment Variables.
- Never stage `.env*` except `.env.example`, `node_modules`, `.next`, build artifacts, waitlist data, or `src/mockups` private screenshots.
- Preserve invite-only access. Do not create production waitlist contacts or make unapproved external writes.
- Apply DB changes only with SQL in `supabase/migrations` and update docs; never paste Markdown into Supabase SQL editor.
- Keep `AGENTS.md`, this file, `docs/agents/STATUS.md`, and both bilingual application guides current after major changes. Ensure operational docs distinguish tested local readiness from hosted acceptance.
- Use `docs/ai-drafting.md`, `docs/supabase-setup.md`, `docs/mvp-release.md`, and `docs/campaign-operations.md` for implementation details.

## Latest owner update — 12 December 2026

- Owner reports the admin control-plane migration 11 was applied after fixing migration order. This has not been independently checked against hosted Supabase.
- Next active engineering item: admin account active/suspended control plus recent account activity. Migration 12 (`202612120002_admin_account_controls.sql`) is under local development and is not hosted. It blocks suspended accounts through `has_early_access`; never deploy the matching UI until the owner/operator applies that migration.
- The user asked for a portable handoff for switching AI agents. `docs/AGENT-HANDOFF.md` is the primary file to provide, `docs/roadmap.md` is the current ordered product plan, and `AGENTS.md` remains repository instruction. See the handoff's exact reading list and security rules.
- Continue after account controls with: investigate missing OpenRouter transactions (without exposing keys or sending unsolicited calls), deepen campaign analytics, define paid plans before implementing billing, then build Knowledge Engine, Community Activation and Testnet Lab. See roadmap for acceptance boundaries.

## 13 December 2026 ? Agent context reconciliation

Reviewed owner-supplied ChatGPT/Gemini discussions against commits 475abf5, 998ad3b and 5366a62. Updated docs/AGENT-HANDOFF.md with implemented P2.5 scope, owner-reported Gemini use, pending hosted checks, intro privacy discrepancy and proposed P2.6/P2.6b scope. External service and competitor claims remain unverified in this review.

## Current implementation update ? 13 December 2026

Follow the latest reconciliation after c08e24d in docs/AGENT-HANDOFF.md. P2.6 interactive blocks are implemented; public goal fallback is removed. Migration 16 refunds failed AI reservations. Refine with AI and P2.6b remain pending. Workspace switcher, wider root scrollbar and top-progress changes are currently uncommitted. Hosted migration/version and production acceptance still require confirmation.

## Current implementation update — 15 December 2026

Follow `docs/AGENT-HANDOFF.md` and `docs/agents/STATUS.md` as the latest source of truth. Completed and verified locally (`tsc --noEmit`, 104/104 tests, `npm run build`): P2.7a Account Profile + Codex legal/export/deletion flows (migrations 17–19), Refine with AI & P2.6b Proof/Bug Report/Block-level Insights (migration 20), P2.7b Participant Profile & cross-device progress sync (migration 21), P2.7c Referral Program with activation-gated one-time workspace AI bonuses (migration 22), Dark-theme `Got stuck`/`Done` contrast fix, and official social links in the public footer (`components/social-links.tsx`). Local product launch films exist separately under `marketing/product-launch-film/` (Codex) and `marketing/product-launch-film-antigravity/` (Antigravity) and remain untracked local assets. Hosted Supabase migration status through migration 22 and production QA on `www.actmodo.com` require owner verification. Next roadmap phase: **P3 — Billing, Subscriptions & Admin Promo Codes** (align pricing/provider/promo mechanics with the owner before enabling paid checkout).

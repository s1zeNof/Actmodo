<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Actmodo shared instructions (all agents)

Read docs/AGENT-HANDOFF.md first when joining without conversation history, then docs/agents/README.md and linked memory. Product roadmap: docs/roadmap.md. Gemini CLI handoff is maintained in root GEMINI.md. Preserve approved landing design, logo, colors, styling, animations and header behavior. Update STATUS.md and CHANGELOG.md after meaningful changes. Never commit secrets, .env files or participant data. Phase 2 Application Foundation is explicitly authorized; read docs/application-foundation.md and docs/supabase-setup.md.

Live: https://www.actmodo.com on Vercel; apex .com redirects to www. Owner confirmed activation. xyz DNS/mail remain at Hostinger. Review Production SITE_URL/APP_AUTH_ORIGIN and Supabase redirect allowlists; code defaults to www.actmodo.com. SITE_URL in lib/site.ts owns canonical origin; use publicUrl for absolute links and future callbacks. Contact remains hello@actmodo.xyz. Read docs/domains.md before domain changes.

Brevo list, attributes and Production variables are configured per owner; sender authentication is pending. Never create production test contacts without explicit permission. npm run check:waitlist is read-only. Preserve existing .env.local secrets. Application access must stay closed by default, with no public registration; only owner-approved confirmed Supabase accounts may use invite-only mode. No service-role client or paid AI service.

src/mockups includes private account screenshots and must not be staged. Only reviewed public/brand assets are deployable. Current wordmark and header logo switching must be preserved. Marketing assets do not authorize website redesign.

Follow docs/interactions.md for smooth state transitions, hover/focus colors, mobile navigation and real loading/error states. Respect reduced motion; do not introduce fake page loaders or pretend planned modules work. Local /app/preview is read-only, clearly labeled and forbidden on Vercel.

Approved marketing framework: ACT — Activate. Create. Transform. Primary slogan: Don't wait. Just ACT. Read docs/marketing-strategy.md. Official X and Telegram channel exist; Instagram setup is ongoing. URLs/handles are not supplied. Assets/templates live in marketing/x-profile and marketing/launch-series. Do not guess social links or publish to accounts without instructions.

Campaign Studio follow-up is authorized: scenario starters, shared preview/public rendering, snapshot publishing, response review and organization logos. Read docs/campaign-studio.md before changing this flow. Apply migrations in order; never substitute hosted verification with local fixtures or enable paid AI without approval.

MVP launch preparation: read docs/mvp-release.md. Keep invite-only access and distinguish local readiness from hosted launch. Participant schema now requires revision, request UUID and consent; use all ten migrations in order. Never log/export participant data to Git or enable paid AI/public signup by inference.

AI drafting supports Gemini, OpenAI and OpenRouter. Owner reports OpenRouter credentials and local global flags are now configured; live model quality/provider acceptance is still unverified. Read docs/ai-drafting.md and GEMINI.md. Real requests require the explicit in-form context-sharing checkbox plus workspace ai_campaigns enablement and a plan with positive request allowance. Use public/synthetic project context for the owner's first test. No paid-model routing; account 402/429 limits must not fail over across accounts. Never reveal or commit keys.

Platform administration: read docs/platform-admin.md and docs/analytics.md. `/app/admin` requires an explicit private platform grant plus confirmed Early Access; workspace admin is insufficient. Migration 8 grants nobody automatically. Migration 11 adds editable plan allowances, workspace overrides/status, membership-role controls and workspace/account activity summaries; owner reports applying it after migrations 1–10. Migration 12 (account active/suspended status and account activity details) is being prepared and is not hosted yet. Never execute hosted migrations unless the owner asks. Analytics uses GTM-5J853CM3 and owner-confirmed GA4 G-9CCP5BRBPP, disabled until ANALYTICS_ENABLED=true after Google settings review. No Google on private app/auth routes; no PII/raw URLs in explicit events. Never add a duplicate GA4 event forwarding tag.

OpenRouter is selected locally by the owner using `meta/muse-ember-1.1:free`; the value of the key must never be read/displayed by an agent. The adapter accepts explicit vendor/model:free IDs only, fixed host, zero maximum price, no model/provider auto-fallback, JSON schema and data_collection=deny. Optional second key only handles 5xx/transport failures; 402/429 never switch accounts. Keys go directly in ignored local env/Vercel, never chat or Git. See docs/application-guide.uk.md for the disabled-workspace troubleshooting flow.

Audience/Insights are implemented private workspace routes, not a full Growth Intelligence release. Read docs/audience-insights.md. Apply migration 9 after prior eight. Contact text is self-reported: group only within workspace, keep blank contacts separate, never claim verified identity or marketing consent. Preserve SQL aggregation and revision-specific task denominators; no fabricated visitor conversion. Annotation writes require owner/admin/member; viewer is read-only.

Campaign Operations now requires migration 10; read docs/campaign-operations.md. Explicit Publish freezes the saved snapshot; dates gate public visibility/intake at request time, without cron. Copies remain manual drafts with new task IDs and no participant/schedule/publication data. Keep idempotent retries, SQL authorization/locking, UTC validation and 25-campaign cap.

## Latest handoff ? 13 December 2026

Read the context reconciliation in docs/AGENT-HANDOFF.md before relying on older provider or P2.5 notes above. Gemini provider use is owner-reported. P2.5 is implemented in commits 998ad3b and 5366a62; hosted migrations 14/15 and deployment QA need confirmation. Migration 12 was previously verified. Explicit OpenRouter model fallback is now implemented; inspect current adapter policy. P2.6/P2.6b remain proposals.

## Current implementation update ? 13 December 2026

Follow the latest reconciliation after c08e24d in docs/AGENT-HANDOFF.md. P2.6 interactive blocks are implemented; public goal fallback is removed. Migration 16 refunds failed AI reservations. Refine with AI and P2.6b remain pending. Workspace switcher, wider root scrollbar and top-progress changes are currently uncommitted. Hosted migration/version and production acceptance still require confirmation.

## Current implementation update — 15 December 2026

Supersedes the 13 Dec status above; see docs/AGENT-HANDOFF.md and docs/agents/STATUS.md for full history. Commits through `4855ebd` plus the current release implement: P2.7a Account Profile & Codex legal/export/deletion flows (migrations 17–19), Refine with AI & P2.6b Proof/Bug Report/Block-level Insights + Topbar AI Quota pill + SVG-to-WebP workspace logos (migration 20), P2.7b Participant Profile, My Campaigns & cross-device progress sync (migration 21), P2.7c Referral Program (`/r/[code]`, Invite & Earn, activation-gated one-time AI bonuses to a single owned workspace, migration 22), Dark-theme `Got stuck` / `Done` contrast fix, and official public footer social links (`components/social-links.tsx`: X `https://x.com/actmodo/`, Telegram `https://t.me/actmodo`, Instagram `https://www.instagram.com/actmodo/`, Threads `https://www.threads.com/@actmodo`). Local verification: `tsc --noEmit`, 104/104 Playwright + PGlite tests, and `npm run build` pass. Hosted Supabase migrations (up through migration 22) and live `www.actmodo.com` acceptance remain owner-confirmed steps. Next planned phase: **P3 — Billing, Subscriptions & Admin Promo Codes** (define plans/provider/rules with owner before billing checkout code). Do not stage local video folders (`marketing/product-launch-film*`), `marketing/2026-12-14-feedback/`, `src/`, `supabase/.temp/`, or `.env*`.

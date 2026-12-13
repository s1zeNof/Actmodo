# Actmodo — handoff for any AI coding agent

**Start here when changing agents.** Repository: `https://github.com/s1zeNof/Actmodo`, branch `main`. Local project: `D:\My IT Projects\Actmodo`.



## Latest reconciliation ? 13 December 2026, after c08e24d

This entry supersedes earlier P2.6 proposal, public-goal and failed-unit notes.

Confirmed in repository commit c08e24d:
- P2.5 polish and P2.6 interactive Quiz, Poll and Rating editors/rendering, AI block generation, participant progress/resume and Brand Kit inheritance are implemented.
- CampaignIntro now renders summary only. The earlier public goal-fallback discrepancy is resolved.
- Campaign goal supports 2,000 characters and campaigns support up to 25 tasks. These are current bounds, not admin-configurable plan settings.
- Migration 16 (202612130001_interactive_blocks.sql) adds interactive configuration and AI reservation linkage. begin_campaign_generation reserves one unit; fail_campaign_generation releases its linked usage event while recording failed status. Hosted behavior depends on the applied SQL version.
- Rich text supports bold, italic, code, HTTPS links and automatic HTTPS URL linking. Task action buttons support up to 10 links with primary/secondary style, ordering and new-tab controls.
- Banner uploads accept PNG/JPEG/WebP up to 5 MB; current normalization uses a 1600 x 1200 bounding box and a 2 MB normalized-output limit. Do not copy earlier chat claims about fixed 1600 x 500 output without checking the implementation.
- Draft recovery is implemented in the campaign editor. Review its actual persistence scope before promising recovery of every theme/customizer change.
- UTC calendar picker offers quick date actions and local-time explanation. Public campaigns have a deadline countdown, themed task-note styling and an animated unavailable/waiting page.
- Shared status/changelog already record the interactive release, but the latest rich-text, refund and UX details were incomplete. Gemini reported 91 passing tests, TypeScript and build for this release. This documentation audit did not rerun those checks.

Current uncommitted working tree:
- Custom workspace switcher in components/application/shell.tsx and app/app/application.css.
- Wider root scrollbar styling in app/globals.css.
- Top-progress component and root-layout changes also exist. They are outside the final pasted status report; inspect before claiming verified behavior or committing.
- src/ remains untracked. Treat private sources as excluded from staging.

Next work and external acceptance:
- Refine with AI is a requested next capability, not implemented by this handoff. P2.6b evidence uploads, structured bug reports and block-level analytics remain pending. Drag-and-drop ordering is not confirmed.
- Hosted application of the latest migration 16, migrations 14/15 readiness and production end-to-end acceptance are not established by this repository audit.
- Gemini suggested rerunning an edited migration 16. Compare hosted schema/version first; use a new forward migration for additional changes to an already deployed migration.

## Context reconciliation ? 13 December 2026

Read this update before older provider and P2.5 status notes.

- Repository commits confirm task outcomes (475abf5), campaign themes/tabbed editor/sidebar/provider changes (998ad3b), and direct banner upload plus intro changes (5366a62).
- P2.5 is implemented in code. Finish hosted verification of migration 15, theme persistence, publish snapshots, banner uploads, contrast, mobile layouts and Brand Kit. Migration 14 also requires hosted confirmation. The earlier schema-version-13 readiness result does not verify migrations 14 or 15.
- The owner reports using Gemini Flash 3.5 Lite. This is a reported configuration, not a model availability or production acceptance check. Never inspect local secrets to infer configuration.
- The OpenRouter adapter now supports explicitly configured AI_FALLBACK_MODELS. Older notes saying all model fallback is disabled are stale. Review lib/ai/http-provider.ts before changes and preserve zero-price restrictions, consent and account-limit handling.
- CampaignIntro currently uses summary.trim() || goal.trim(). The supplied strategy discussion recommends keeping the internal goal private even when summary is empty. This difference needs review before treating the public intro work as complete.
- P2.6 Interactive Campaign Studio and P2.6b Feedback & Evidence are proposals from the supplied discussions. Candidate work includes typed blocks, Quiz/Poll/Rating, drag-and-drop, bug reports/evidence, saved progress and block insights. They are not implemented or approved releases by implication.
- P3 billing remains planned. Proposed partner access duration and promotional prices are hypotheses awaiting owner decisions.
- Positioning should explain the customer outcome: Web3 teams guide people through onboarding or product tests, collect useful observations and use them to improve the product. Lead with that workflow. Use the ACT manifesto sparingly.
- Supplied ChatGPT notes report a Notion Operating Dashboard, CRM, roadmap and partner research updates. Notion changes and prospective leads were not independently inspected during this handoff.
- SellWithBoost design partnership, Help Shape Actmodo research campaign, discovery, XP and Senzo Studio component reuse are proposals. Partner outreach, source verification and architecture assessment remain separate work.
- Claims in the pasted discussions about competitor shutdown dates, current AI models and competitor capabilities require fresh official-source verification before publication or implementation.

## Read first

1. `AGENTS.md` — mandatory repository rules and current owner decisions.
2. `docs/agents/README.md` — shared memory maintenance process.
3. `docs/agents/STATUS.md` — current implementation, validation and unresolved work. Prefer its newest dated entry over older notes.
4. `docs/agents/DECISIONS.md` — settled product/security decisions.
5. `docs/agents/ARCHITECTURE.md` — routes, code boundaries, data/security model.
6. `docs/roadmap.md` — ordered product work and implemented/planned distinction.
7. `GEMINI.md` only when using Gemini CLI; keep it aligned with STATUS and this file.

Then read only the feature docs that match the task:

- App routes and current capabilities: `docs/application-guide.en.md` or `docs/application-guide.uk.md`
- Database/auth/RLS: `docs/application-foundation.md`, `docs/supabase-setup.md`
- Admin: `docs/platform-admin.md`
- Campaign authoring/publishing: `docs/campaign-studio.md`, `docs/campaign-operations.md`
- AI provider and consent: `docs/ai-drafting.md`
- Audience/results: `docs/audience-insights.md`
- Analytics: `docs/analytics.md`
- Release process: `docs/mvp-release.md`

Suggested first instruction when starting with another agent:

> Continue Actmodo from the repository state. Read `AGENTS.md`, `docs/AGENT-HANDOFF.md`, then the linked current status/decision/architecture/roadmap and the feature documents relevant to the task. Inspect `git status` before editing. Do not overwrite unrelated owner changes. Tell me what is implemented, what is only planned, what is still pending in hosted services, and validate changes with synthetic/local checks. Do not read or request secrets, participant exports, or perform hosted writes without my explicit instruction.

## Product, brand, and owner constraints

- Actmodo is an AI-assisted operating workspace for Web3 teams. Brand: **ACT — Activate. Create. Transform.** Slogan: **Don't wait. Just ACT.**
- The public landing page and its logo, colors, typography, animations and header behavior are approved. Don't alter them for app work.
- Canonical domain is `https://www.actmodo.com`. Business contact mailbox remains `hello@actmodo.xyz`.
- Stack: Next.js App Router/React/TypeScript, Supabase Auth/Postgres/Storage, Vercel, Brevo waitlist. Private Early Access/invite-only; no public signup.
- Do not build billing or claim future modules are live. Current AI allowances are admin-configured totals, not recurring subscriptions.
- OpenRouter provider adapter is implemented; owner reported no usage/transactions for earlier requests. Real provider acceptance remains unverified; do not claim otherwise or trigger paid/live calls without explicit owner intent.

## Current implementation and next item

- Working product includes app auth (Google/Discord/email invite-only), workspaces/projects/knowledge sources, AI & manual Campaign Studio (editor, desktop/mobile preview, explicit publish, campaign operations), public participation (`/p/:workspaceSlug/:campaignSlug`), response review/export, Audience, upgraded Insights (UTC windows/custom ranges, campaign filter, period comparison, per-task review breakdown, filtered CSV export), and Platform Admin (plans, workspace overrides, account active/suspended controls & activity).
- Hosted Supabase readiness verified read-only via `npm run check:mvp` and `mvp_readiness()` on 12 Dec 2026: `schema_version: 13`, all 11 readiness flags `true` (`audience_insights`, `insights_analytics`, `account_controls`, `admin_control_plane`, `campaign_operations`, `ai_draft_pipeline`, `participation_guards`, `campaign_snapshots`, `rls_enabled`, `logo_bucket`, `platform_admin_pipeline`).
- Owner verified live AI Campaign Builder generation end-to-end; safe non-leaky provider error classification (`auth`, `payment`, `model_or_params`, `timeout`, `upstream`) is implemented.
- Public marketing site includes 6 Solutions SEO pages with responsive mega menu & card slider, winter Santa wordmarks (`WINTER_BRANDING`), responsive snowfall, and Sell With Boost footer badge.
- Owner-approved next engineering slice (**P2.5**): **Campaign Page Customizer & 5 Web3 Themes** (structured JSON theme system frozen in `published_snapshot`, 5 presets, Hero banner, Quick Links, Info Callout, Mini FAQ, Custom Thank-You Screen, Workspace Brand Kit, Contrast Guard) plus **Honest Task Feedback Outcomes** (`Completed / Got stuck / Skipped`), followed by **P3** subscription/plan design and **P4** product modules. See `docs/roadmap.md`.
- Check `git status` before editing. There may be owner/agent changes in the shared working tree; don't discard or overwrite unrelated modifications.

## Safety and verification rules

- Never read, print or commit `.env.local`, API keys, passwords, participant records, waitlist exports, or private `src/mockups` screenshots. Use `.env.example` only for variable names.
- Don't create production users/contacts or send live provider requests as a test. Treat local `.env.local` as potentially connected to hosted Supabase.
- Every DB change is a new numbered SQL migration. Do not paste Markdown into the Supabase SQL editor. Apply hosted migrations only after owner/operator review; report which exact migration(s) need manual application.
- Maintain narrow security-definer RPCs with authorization checks, fixed search paths, RLS, bounded inputs and audit records. Never add a service-role client or broad tenant bypass.
- Keep consent meaningful: project context/saved-source excerpts may be sent to an external AI provider only after explicit consent; participant responses are excluded.
- Use synthetic loopback fixtures/PGlite for tests. State clearly that those do not prove hosted provider, auth, email or database behavior.
- After meaningful changes update `docs/agents/STATUS.md`, `docs/agents/CHANGELOG.md`, feature docs and `GEMINI.md` if the handoff changed. Don't commit/push unless asked.

## Quick references

- Product roadmap: `docs/roadmap.md`
- Ukrainian overview: `docs/product-overview.uk.md`
- Supabase migration sequence: `supabase/migrations/` (apply in filename order; verify current hosted schema first)
- App local start: `npm run dev` → `http://127.0.0.1:3000/app`
- Main local checks: `npm run typecheck`, `npm run build`, `npm run test:studio`; PostgreSQL migration tests are in `tests/` and run via Playwright.

# Actmodo — handoff for any AI coding agent

**Start here when changing agents.** Repository: `https://github.com/s1zeNof/Actmodo`, branch `main`. Local project: `D:\My IT Projects\Actmodo`.




## 2026-12-13 ? Legal pages, personal export and controlled account closure

Implemented locally, awaiting owner review before commit/push:
- Public /privacy and /terms with canonical metadata, sitemap entries and links in landing footer, login, campaign footer/consent area and profile security.
- GET /app/profile/export uses requireUser (verified Auth + Early Access), explicit account metadata allowlist and export_my_personal_data scoped to auth.uid(). Private no-store JSON attachment; own profile/memberships, latest 200 own audit events and latest 50 own closure requests. Participant submissions and other users' records are excluded.
- New migration 19: 202612130004_account_privacy.sql, sequentially after profile_languages. Own-request SELECT RLS, checked request/cancel RPCs, active-workspace sole-owner blockers, unique active request and workspace/account locking. SQL never deletes Auth accounts, workspaces or team audit history.
- Profile lists blocking workspaces by name/slug and links to their team page. Otherwise DELETE plus checkbox records a request. Pending/reviewed requests can be cancelled by their owner.
- /app/admin/deletion-requests requires platform-admin authorization, paginates active requests and records manual triage via Mark reviewed. This action does not complete deletion. Operators must recheck identity, current sole ownership and retention before processing through the support procedure.
- Missing migration fails closed for closure and returns an unavailable export response; existing profile editing remains usable.
- Verified npx tsc --noEmit, production build and npm test (97 passing tests). New Playwright browser/loopback tests cover legal routes/canonical/sitemap and private authenticated export headers; PGlite executes migrations 1?19 and verifies cross-user export isolation, bounded audit history, owner blocking, request idempotency, own cancellation and admin/anon boundaries.
- Hosted migration was not applied. Production behavior remains unverified. Legal text is prepared for owner review. Confirm the operator's legal identity/contact address, applicable jurisdictions, actual processor regions and retention schedule before treating it as the final legal notice.

## Latest update — 15 December 2026 (P2.7c Release, Public Footer Social Links & Dark-Theme Contrast Fix)

- Ready to commit & push to `main` (verified locally: `npx tsc --noEmit`, **104/104** Playwright + PGlite tests, `npm run build`):
  - **P2.7c Referral Program** (migration 22: `supabase/migrations/202612140002_referral_program.sql`, `schema_version: 22`): `/r/[code]` redirect + HttpOnly cookie, `/auth/callback` attribution, Invite & Earn dashboard in `/app/profile#referrals`, activation-gated one-time AI unit bonuses (`+5 / +3 / +10 / +20`) scoped to ONE owned active workspace, read-only `/app/admin` referral metrics, and `tests/referral-program.spec.ts`.
  - **Official social links in public footer** (`components/social-links.tsx`, `components/landing.tsx`, `components/legal-page.tsx`, `app/globals.css`, `tests/social-links.spec.ts`): X (`https://x.com/actmodo/`), Telegram (`https://t.me/actmodo`), Instagram (`https://www.instagram.com/actmodo/`), and Threads (`https://www.threads.com/@actmodo`) with `aria-label`, `:focus-visible`, and `target="_blank" rel="noopener noreferrer"`, verified on desktop (1440px) and mobile (390px) with zero horizontal overflow.
  - **UI polish:** Fixed Dark-theme (`Dark Protocol`) contrast on `.p-task-card.outcome-done` / `.outcome-stuck` / `.outcome-skipped` and `.p-stuck-note textarea` (`app/p/campaign.css`), and fixed `·` separators in legal footers.
- Local marketing film productions in `marketing/product-launch-film/` (Codex) and `marketing/product-launch-film-antigravity/` (Antigravity) remain untracked local assets alongside `marketing/2026-12-14-feedback/`, `src/`, and `supabase/.temp/`.
- **Hosted status:** Migrations through migration 22 and live `www.actmodo.com` QA remain owner-verified steps.
- **Next active roadmap phase:** **P3 — Billing, Subscriptions & Admin Promo Codes** (align tiers, payment provider, monthly quota reset, and promo-code rules with owner before implementing live checkout).

## Latest update — 14 December 2026 (P2.7c Referral Program & AI Unit Rewards)

- Pushed `4855ebd` to `main`: P2.7b Participant Profile, My Campaigns & Cross-Device Progress (migration 21).
- Implemented **P2.7c — Referral Program & AI Unit Rewards** (migration 22: `supabase/migrations/202612140002_referral_program.sql`, currently local awaiting owner review):
  - **Database & anti-abuse (`migration 22`):** Adds `referral_code`, `referral_workspace_id`, and `referral_clicks` on `public.profiles`; adds RLS-protected `public.referrals` and idempotent `public.referral_rewards` tables; blocks self-referrals, duplicate attribution, and retroactive claims after publishing a campaign; triggers activation automatically inside `public.set_campaign_status(..., 'published')` ONLY when an invited user publishes a real campaign in a workspace they own.
  - **One-time workspace rewards:** Grants `+5 AI units` to the referrer's chosen (or earliest) owned active workspace, `+3 welcome AI units` to the invited user's activated workspace, plus idempotent milestone bonuses (`3 activated → +10 AI units`, `5 activated → +20 AI units`) via `private.grant_workspace_ai_bonus` + `audit_events`. Never rewards signup alone and never increases limits across all workspaces.
  - **Attribution & UI:** Public `/r/[code]` redirect route (`app/r/[code]/route.ts`) increments `referral_clicks` and sets HttpOnly 30-day `actmodo_ref` cookie; `/auth/callback` auto-claims attribution on sign-in without blocking login; `/app/profile#referrals` adds Invite & Earn dashboard (copy link, click/registered/activated/bonus stats, 1/3/5 milestone bars, owned reward destination workspace selector, reward history, and manual invite code entry); `/app/login` and `/app/onboarding` show referral cookie hints; `/app/admin` shows read-only aggregate referral metrics via `admin_referral_overview()`.
  - Next roadmap phase after P2.7c review & commit: **P3 — Billing, Subscriptions & Admin Promo Codes**.

## Latest update — 14 December 2026 (P2.7b Participant Profile, My Campaigns & Cross-Device Progress)

- Pushed `0d459b7` to `main`: Refine with AI, P2.6b Proof of Action / Bug Report / Block-level Insights (migration 20), Topbar AI Quota pill, derived-dirty Publish fix, stale onboarding draft fix, and safe SVG-to-WebP workspace logo rasterization.
- Implemented **P2.7b — Participant Profile, My Campaigns & Cross-Device Progress** (migration 21: `supabase/migrations/202612140001_participant_profile.sql`, currently local awaiting owner review):
  - Reuses the single Supabase Auth account (`auth.users` + `public.profiles`) — anonymous `/p/...` participation stays 100% open and unchanged, participant activity is strictly private by default, and never grants Workspace access.
  - Added curated **Interests & expertise** tags (up to 8) on `public.profiles` + `/app/profile`.
  - Added optional `participant_user_id` stamping on `campaign_submissions` when signed in (via `supabaseServer()` in `submitCampaignEntry`, falling back to `supabasePublic()` for anonymous visitors).
  - Added `participant_campaign_progress` table with user-scoped RLS + debounced cross-device progress sync (`save_my_campaign_progress`, `get_my_campaign_progress`) and `get_my_participant_activity` RPC powering the new **My campaigns & participation** section on `/app/profile` (real counts, in-progress resume links, completed history, bug report & proof stats).

## Latest update — 13 December 2026 (Refine with AI & P2.6b Feedback/Evidence/Block Insights)

- Pushed `7a14cb2` to `main`: P2.7a Account Profile (`/app/profile`, migrations 17–18, 11 profile languages excluding Russian, clickable bio links) plus Codex's `/privacy`, `/terms`, personal data export (`/app/profile/export`), and controlled account closure requests (migration 19).
- Implemented **Refine with AI** and **P2.6b — Feedback, Evidence & Block-level Insights** (migration 20: `supabase/migrations/202612130005_refine_and_evidence.sql`, currently local awaiting owner review):
  - **Refine with AI:** `AiRefinePanel` inside `CampaignEditor` (`Content & tasks`) with quick prompts, explicit context-sharing consent, 1-click Undo (`aiUndoSnapshot`), draft-only updates (never touches live published snapshot until explicit Save + Publish), atomic reservation via `begin_campaign_refinement` / `complete_campaign_refinement`, auto-refund via `fail_campaign_generation`, and 8-failed/5-minute workspace abuse guard.
  - **P2.6b Blocks:** Added `proof` (Proof of Action: `url`, `tx_hash`, or `text` input) and `bug_report` (structured severity `low`/`medium`/`high`/`critical`, repro steps, optional HTTPS link, or `No bugs found` option) across editor, Live Preview, public `/p/...` participation, and AI generation/refinement schemas.
  - **Block-level Insights:** Added `workspace_block_insights` SQL RPC + interactive block cards on `/app/w/[workspaceId]/insights` (quiz accuracy & option bars, poll vote distribution, rating average & score pills, proof counts, bug severity breakdown) and formula-safe `Export blocks CSV` (`section=blocks`).

## Latest update — 13 December 2026 (P2.7a Account Profile & KB compression, uncommitted)

- Pushed `cf5e633` to `main`: custom sidebar Workspace Switcher, wider root page scrollbar (`13px`), global real-activity `TopProgressBar`, Vercel-safe `4.5mb` Server Action body limit, and adaptive Sharp KB compression (`normalizeBanner` 4 MB input → ~80–350 KB WebP; `normalizeAvatar` 256×256 WebP ~10–40 KB).
- Implemented **P2.7a — Account Profile & Identity Foundation** (currently uncommitted, awaiting owner review before commit/push):
  - Migration 17 (`supabase/migrations/202612130002_account_profile.sql`): extends existing `public.profiles` (`username` unique/reserved-checked, `bio`, `language`, `timezone`, `avatar_path`, `profile_visibility` defaulting to `'private'`, `updated_at`), adds `user-avatars` bucket with user-scoped Storage RLS, narrow `update_my_profile` and `set_my_avatar` RPCs, and updates `mvp_readiness()` to `schema_version: 17`.
  - Route `/app/profile` (`app/app/profile/page.tsx`, `components/application/profile-view.tsx`, `lib/application/profile-actions.ts`, `lib/application/profile-validation.ts`): Overview, Personal Information + avatar upload/remove, real My Workspaces with membership roles, real Connected Accounts (Supabase Auth identities), Preferences, and Security & Privacy (email change via Auth confirmation, password update, sign out current/all sessions, private-by-default & controlled deletion notice).
  - Upgraded `AppShell` user menu (sidebar footer + topbar avatar) with real avatar rendering and quick links (`My profile`, `Account settings`, `My workspaces`, `Platform admin`, `Sign out`).
  - Verified with `npx tsc --noEmit`, `94/94` Playwright + PGlite tests (including new `tests/account-profile.spec.ts`), and `npm run build`.
  - Hosted Supabase migrations 16 & 17 and production acceptance on `www.actmodo.com` remain owner-verified steps.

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

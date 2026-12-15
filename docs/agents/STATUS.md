# Current state

Updated: 2026-12-15 (Europe/Kyiv).

## 2026-12-15 — P2.7c Referrals, Public Social Footer & Dark-Theme Contrast Fix (pushed to `main`)

- Pushed `4855ebd` to `main` (P2.7b Participant Profile, My Campaigns & Cross-Device Progress; migration 21).
- Implemented **P2.7c** (`supabase/migrations/202612140002_referral_program.sql`, migration 22, `schema_version: 22`):
  - Unique `referral_code`, `referral_workspace_id`, `referral_clicks` on `public.profiles`; RLS-protected `public.referrals` and idempotent `public.referral_rewards` ledger.
  - Server-enforced anti-abuse: zero rewards on signup alone, self-referral blocked, duplicate attribution blocked, retroactive attribution after publishing blocked.
  - Activation hook in `set_campaign_status(..., 'published')`: grants one-time `+5 AI units` to referrer's single designated owned active workspace, `+3 welcome AI units` to invited builder's workspace, plus `3 → +10` and `5 → +20` activation milestones.
  - Public `/r/[code]` redirect + HttpOnly `actmodo_ref` cookie, automatic attribution in `/auth/callback`, **Invite & earn** (`#referrals`) UI in `/app/profile`, referral cookie notices in `/app/login` and `/app/onboarding`, and read-only aggregate referral overview in `/app/admin`.
  - Added official social links (`components/social-links.tsx`: X, Telegram, Instagram, Threads) to the public landing and legal footers with accessible labels, focus rings, and safe external-link attributes (`tests/social-links.spec.ts`), plus fixed Dark-theme `Got stuck` / `Done` card contrast (`app/p/campaign.css`) and legal footer `·` separators.
- Verified `npx tsc --noEmit`, **104/104** Playwright + PGlite tests (including `tests/referral-program.spec.ts` and `tests/social-links.spec.ts`), `npm run build`, and desktop/mobile (1440px / 390px) public footer checks. Local launch films (`marketing/product-launch-film/`, `marketing/product-launch-film-antigravity/`) remain untracked local assets. Hosted migration 22 and production QA on `www.actmodo.com` remain pending owner verification. Next phase: **P3 — Billing, Subscriptions & Admin Promo Codes**.

## 2026-12-14 — P2.7b Participant Profile, My Campaigns & Cross-Device Progress (pushed in 4855ebd)

- Pushed `0d459b7` to `main` (Refine with AI, P2.6b Proof/Bug Report/Block-level Insights, AI Quota topbar pill, derived-dirty Publish fix, stale onboarding fix, safe SVG-to-WebP logos; migration 20).
- Implemented **P2.7b** (`supabase/migrations/202612140001_participant_profile.sql`, migration 21, `schema_version: 21`):
  - Curated Web3 **Interests & expertise** (up to 8 tags) on `public.profiles` and `/app/profile`.
  - Optional `participant_user_id` stamped automatically on `campaign_submissions` for signed-in participants while keeping anonymous `/p/...` participation intact.
  - User-scoped `participant_campaign_progress` table + RLS + debounced cross-device sync (`save_my_campaign_progress` / `get_my_campaign_progress`) and **My campaigns & participation** section on `/app/profile` (`get_my_participant_activity`).
  - Added `tests/participant-profile.spec.ts` covering validation, cross-device progress, anonymous fallback, and PGlite RLS isolation.

## 2026-12-13 — Refine with AI & P2.6b Feedback, Evidence & Block-level Insights (local, awaiting review)

- Pushed `7a14cb2` to `main` (P2.7a Account Profile + Codex `/privacy`, `/terms`, personal export & deletion requests; migrations 17–19).
- Implemented **Refine with AI** (`lib/application/ai-actions.ts`, `components/application/ai-refine-panel.tsx`, `begin_campaign_refinement` / `complete_campaign_refinement` in migration 20) with draft-only edits, 1-click Undo, explicit consent, auto-refund on failure, and failed-attempt rate guard.
- Implemented **P2.6b** (`proof` Proof of Action and `bug_report` structured Bug Report blocks in editor/preview/public/AI) + **Block-level Insights** (`workspace_block_insights` SQL RPC, interactive cards on `/app/w/[workspaceId]/insights`, and `section=blocks` CSV export).
- New migration 20: `supabase/migrations/202612130005_refine_and_evidence.sql` (`schema_version: 20`). Not yet applied to hosted Supabase.

## 2026-12-13 — P2.7a Account Profile & KB Image Compression (local, awaiting review)

- Pushed `cf5e633` to `main`: Workspace Switcher, wider root scrollbar, global `TopProgressBar`, Vercel-safe `4.5mb` body limit, and adaptive Sharp KB compression for banners/logos/avatars.
- Implemented **P2.7a — Account Profile & Identity Foundation** locally (ready for owner review before commit/push):
  - Migration 17 (`supabase/migrations/202612130002_account_profile.sql`) extending `public.profiles` + `user-avatars` Storage bucket/RLS + `update_my_profile` & `set_my_avatar` RPCs (`schema_version: 17`).
  - Workspace-independent `/app/profile` route (`app/app/profile/page.tsx`, `components/application/profile-view.tsx`) and upgraded `AppShell` user dropdown menu with real avatar support.
  - Added `tests/account-profile.spec.ts` covering validation, `normalizeAvatar`, and PGlite Migration 17 RLS/isolation/privilege-escalation checks (**94/94** tests passing).
- Pending owner action for hosted production: apply migrations 16 and 17 in Supabase SQL Editor and complete production QA on `www.actmodo.com`.

## 2026-12-13 — P2.5 polish, P2.6 Interactive Campaign Engine & Studio UX

- Completed **P2.5 polish** and **P2.6 Interactive Campaign Engine** (`supabase/migrations/202612130001_interactive_blocks.sql`, migration 16):
  - Added typed interactive campaign blocks (`quiz` with auto-check, `poll` vote, `rating` 1–5 / 1–10 scale) with participant progress bar and `localStorage` resume on `/p/...`.
  - Enabled automatic Workspace Brand Kit inheritance for newly created campaigns and raised limits (`goal` up to 2,000 chars, up to 25 tasks per campaign).
  - Implemented automatic AI workspace unit refund on failed provider attempts (`usage_event_id` on `ai_draft_requests`).
  - Added safe Telegram-style inline rich text formatting (`RichText` / `RichTextarea`: bold, italic, code, `[label](https://...)`, auto-linked `https://` URLs) and per-task Action Buttons (`Add button / link`, up to 10 per step, configurable style/new-tab/order) stored in `campaign_tasks.config`.
  - Upgraded Hero Banner upload (`bodySizeLimit: "6mb"`, up to 5 MB upload, `fit: "inside"` up to `1600×1200` WebP) with custom Actmodo sliders + direct `Drag on preview` (LMB pan, wheel zoom 50–200%, RMB reset, floating HUD) and automatic `localStorage` draft recovery in `CampaignEditor`.
  - Replaced native HTML `datetime-local` schedule inputs with a custom Actmodo `UtcDateTimePicker` (calendar popover, UTC time selects, quick presets, live local-time hint), replaced the raw ISO deadline text with a lime-outlined live `CountdownBanner`, upgraded the unavailable/scheduled campaign screen (`not-found.tsx`) with an animated vector SVG scene, and styled global custom scrollbars.
  - Fixed Live Preview typography/color specificity against `.app-surface`, Pill-mode `textarea` border-radius, `.p-task-notes` theme inheritance, Quick Links / FAQ reordering, and Thank-You CTA `https://` inline notice.
- Owner must apply migration 16 (`202612130001_interactive_blocks.sql`) in hosted Supabase SQL Editor before relying on interactive blocks, 25-task limit, 2000-char goal, or AI unit refunds in production.

## 2026-12-12 — Admin control plane and cross-agent handoff

- Owner reports migration 11 (`202612120001_admin_control_plane.sql`) has now been applied after migration 10. This is owner-reported, not an independent hosted database inspection.
- Implemented local migration 12 (`202612120002_admin_account_controls.sql`): account active/suspended status, immediate protected-route/RLS denial via `has_early_access`, guarded operator RPC, account activity summaries, and suspension reason visible only to platform admins.
- `/app/admin` now presents separate Early Access and account status controls, platform/workspace event history and actor membership context. Platform administrator accounts and self-suspension are protected.
- Added `docs/AGENT-HANDOFF.md` as a concise starting point for any new AI agent, and `docs/roadmap.md` as the prioritized product/engineering plan. Individual feature docs remain the source of implementation detail.
- Validation: PGlite exercises migrations through 12, including account suspension/reactivation and denial; TypeScript, production build, formatting and full synthetic admin/studio UI checks pass. Migration 12 is not hosted and the updated UI requires it before deployment.

## Owner-approved scope and infrastructure

- Owner supplied Supabase project ref wcekxmdvmtnuevgydyvf; project URL https://wcekxmdvmtnuevgydyvf.supabase.co. The project-scoped Supabase MCP server was added to local Codex and CLI OAuth login succeeded. Its tools have not appeared in the current running session yet; no hosted migrations/auth settings were changed by this setup.
- Owner reports Google, Discord and email configured in Supabase. Login now supports all three through shared PKCE/getUser/Early Access verification. Provider secrets remain in Supabase. Real provider consent/linking is not verified by local tests.

- Phase 2 Application Foundation is now authorized. The prior /app prohibition is superseded.
- Approved landing, current logo, animations and scroll header must remain unchanged.
- Marketing framework: ACT — Activate. Create. Transform. Main slogan: Don't wait. Just ACT.
- Source: https://github.com/s1zeNof/Actmodo, main. Local: D:/My IT Projects/Actmodo.
- Live landing: https://www.actmodo.com on Vercel. Legacy xyz DNS/mail at Hostinger; hello@actmodo.xyz unchanged.
- Owner confirms actmodo.com is active and canonical; preserve the xyz mailbox.
- Brevo list/attributes/Production variables configured per owner; authentication and real waitlist test still pending. No production test contacts authorized.
- Official X and Telegram channel created. Instagram setup ongoing. No account URLs/handles supplied; none guessed.

## MVP release preparation - 2026-12-11

- Owner requested progress toward launching the MVP. Current release scope remains invite-only campaign workflows; paid AI/public registration are not authorized by this request.
- Added per-task participant notes/evidence and explicit sharing consent. The new submission RPC validates published revision, required/known task IDs, bounded answers and consent; per-form request UUID/fingerprint makes identical retries idempotent. It replaces the old 6-argument public RPC to prevent bypass.
- Database row locking enforces basic limits: 20 new responses/minute/campaign and 10,000/campaign. This is not participant identity verification or comprehensive bot/Sybil defense.
- Team responses now have exact status counts, filters, 20-row pagination and no-store streamed CSV export for owner/admin/member (viewer denied). CSV quotes fields and neutralizes formula prefixes. SQL aggregation fixes counts beyond Data API default row limits; overview now tracks campaign publication and real responses.
- New migration: `202612110002_mvp_participation.sql` after the existing five. Read-only `mvp_readiness()` returns schema/Storage/RLS flags without PII; `npm run check:mvp` diagnoses launch configuration without writes or secret output.
- Live read-only check: landing and `/app/login` return HTTP 200 with private app noindex; `/app/login` still shows the closed gate. Supabase `get_published_campaign` returns null for a nonexistent slug, but `mvp_readiness` is not installed. Hosted release schema, Storage and live auth are not verified. Local app/Brevo env values exist; existing values were neither printed nor overwritten.
- Supabase/Vercel tools are absent and browser access host is unavailable in this session. No hosted schema/auth/permissions/account/participant changes were made. Owner clarification on migration/Production variable status is pending.
- Re-read the original Phase 2 brief: the MVP explicitly includes real AI generation. Prepared Gemini/OpenAI structured-output adapters and a seventh migration (`202612110003_ai_draft_requests.sql`) with creator/tenant-bound idempotent reservations and atomic approved quota checks. UI requires context-sharing consent. Global provider/sharing flags, an operator-enabled workspace feature and nonzero plan allowance are all required; none enabled in the real environment. Only missing blank optional AI fields were appended to .env.local, preserving existing values.
- Provider and model/budget choice is pending owner input. Adapters are tested with synthetic fetch; a child-process-only local interceptor verifies the real Next AI action/draft-save flow with zero external AI calls. Model validity/provider billing/data policy and real generation remain unverified. See docs/ai-drafting.md.
- `docs/mvp-release.md` contains exact rollout/acceptance steps and limits. Existing privacy/terms placeholder, email delivery and approved-account acceptance remain launch prerequisites; do not call the MVP publicly launched.

## Campaign Studio follow-up

- Owner authorized continuing the proposed next slice after supplying Domino screenshots. Preserve the Actmodo design; no cloned developer workbench, arbitrary code execution or paid model selection.
- Added 5 scenario starters: Community onboarding, Product feedback, Testnet exploration, Learning campaign and a genuinely empty Blank campaign. They are deterministic editable structures, not external AI generation.
- Editor has live draft preview with desktop/mobile width controls using the same CampaignIntro/CampaignSteps components and participant CSS as the public page. Preview never submits participation.
- Published campaigns now read an explicit saved snapshot. Saving a draft does not update public content; publishing promotes the saved draft. Unsaved edits disable the publish button. Submission rows retain the published revision and task snapshot, so later task edits do not rewrite historical context.
- Participant responses support New / Reviewed / Needs follow-up statuses through a role-checked RPC.
- Workspace logos: optional onboarding upload and settings replacement/removal, 2 MB limit, PNG/JPEG/WebP decoded and normalized to a metadata-free 512 px WebP. Owner/admin only. Workspace-scoped Storage policies and a public logo bucket (brand images, never participant/private files). No service-role client.
- Apply new migrations in order after the two foundation/campaign migrations: `202612100001_campaign_studio.sql`, then `202612100002_workspace_logos.sql`, then `202612110001_empty_draft_snapshots.sql`. Hosted application is not verified by local fixture checks; Supabase MCP tools remain unavailable in this session.
- Owner reports posting the introduction to X, Telegram and Instagram on Dec 9. Prepared Dec 11 manifesto copy in marketing/launch-series/posts/2026-12-11-brand-manifesto.md; use existing 02-brand-manifesto exports. Nothing published by the agent.

## Application Foundation

- Separate /app shell and scoped application CSS; no marketing page edits.
- Closed-by-default access gate; Google/Discord/email PKCE flows, server-verified sessions and database Early Access approval grants. Unapproved sessions are locally signed out; cancellation/expired/error states are handled safely.
- Onboarding transaction creates profile/workspace/owner/first project. Projects, saved context notes/URLs, member roles, invitations/acceptance, workspace rename, real-data overview, activity, local search and user menu implemented.
- Campaigns slice implemented: workspace campaign list, local structured context-based draft & manual draft creation, task editor (reorder/edit/publish/archive), participant submissions view, public `/p/:workspaceSlug/:campaignSlug` participation/feedback route and atomic `reserve_ai_budget` SQL ledger.
- SQL migrations (`202612090001_foundation.sql` and `202612090002_campaigns.sql`) with multi-tenant RLS, narrow RPC writes, project/member/source/campaign limits, plans, disabled feature flags, audit/usage foundations. Embedded PostgreSQL tests exercise the real schema/permissions.
- Owner reports testing the foundation and fixing bugs with Gemini. Hosted auth/email/persistence are not independently verified by this agent. See docs/supabase-setup.md for exact operator steps; .env.local only gains missing empty fields.
- /app/preview is a local-only read-only empty state, enabled with npm run dev:app. No simulated account, sample traction or writes. Forbidden on Vercel.
- AI provider adapters are implemented but disabled by default (`ai_request_limit = 0`, blank approval/enablement flags). Deterministic scenario starters remain available without external calls. See docs/ai-drafting.md for gated enablement.
- Landing header CSS fix: `.logo.logo-switch` now uses `display: inline-grid` in `app/globals.css` so desktop nav centering, scroll logo crossfade and mobile header layout stay aligned.

## Marketing materials

- Three X header candidates remain in marketing/x-profile, awaiting selection.
- marketing/launch-series contains three launch posts across four sizes, plus six reusable templates across four sizes: 12 campaign PNGs + 24 template previews with editable SVGs, content JSON, renderer, exact logo, fonts/licenses and original supporting art.
- Gallery: marketing/launch-series/index.html. Owner reports posting introduction materials on Dec 9; nothing posted/uploaded by the agent.

## Verification and next steps

TypeScript, production build, Prettier formatting check, 63 automated Playwright/PGlite tests (including foundation & campaigns RLS/publishing/anon-submission/budget checks) and local auth browser smoke (`npm run test:auth`) passed. Campaign Studio browser smoke (`npm run test:studio`) also passed on synthetic loopback data, including 320/390/768/1440 responsive checks, save/publish/participation, logo upload/removal, response review/filter/pagination, streamed CSV above 4.5 MB and mocked AI generation with no external calls. Server UTC/browser Kyiv timezone checks passed. Local UI checks do not prove hosted Supabase authentication or delivery. Owner must apply any outstanding migrations in filename order (see docs/supabase-setup.md), keep public signup disabled, use approved confirmed accounts and configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ACCESS_MODE=invite-only` and `APP_AUTH_ORIGIN` before testing live auth and persistence. Keep production `APP_ACCESS_MODE` closed until hosted setup is verified. Final landing regression, local read-only preview and Vercel-mode closed-access smoke checks also passed; approved landing assets/styles were not changed in this follow-up. Next engineering slice: verify the release schema/Production auth on hosted Supabase/Vercel, obtain provider/model/sharing/budget approval and perform one controlled real-provider acceptance flow. Testnet/Growth remain future work.

## Platform admin and analytics ? December 11 follow-up

- Implemented /app/admin with independent explicit administrator permission, SQL counts, paginated users/workspaces/campaigns/audit, confirmed-account Early Access controls, existing-plan/AI-feature changes and archive/draft moderation. All mutations check server and SQL permissions and append private audit metadata. Migration 8 grants nobody automatically; hosted migration/bootstrap still pending.
- Owner confirmed GA4 G-9CCP5BRBPP, container GTM-5J853CM3. Public-only consent and explicit sanitized interaction/conversion events are implemented. ANALYTICS_ENABLED remains blank/off; previews stay off. No Google on private routes. Published tag capability/automatic-detection flags warrant settings/network review; they do not prove personal-data transmission. No real Google delivery test performed. See docs/analytics.md and docs/platform-admin.md.
- 67 automated tests, TypeScript, production build, formatting and synthetic browser checks passed, including admin actions/audit/responsiveness, consent rejection/withdrawal and sanitized waitlist events without production contacts. Real hosted permissions and Google Realtime acceptance remain manual.

## Domain activation and waitlist follow-up

- Owner confirms platform admin works in hosted deployment; this is owner-reported acceptance, not an agent inspection of DB grants.
- Owner confirms actmodo.com active. Read-only HTTP check: apex redirects to www.actmodo.com, both resolve 200; canonical still xyz at check. Code default now www.actmodo.com. Existing Production SITE_URL/APP_AUTH_ORIGIN and Supabase Auth settings need owner review; email stays hello@actmodo.xyz. This supersedes earlier pending-domain notes.
- Added guarded /app/admin/waitlist, read-only configured Brevo list, email/creation date, 20/page, no-store, safe errors. No contact creation/email/approval or new migration. Real contact contents were not downloaded into logs/files.
- Added docs/beta-test-guide.md with Senzo Crypto Lab acceptance flow and prioritized roadmap. Real AI activation/provider/budget approval remains pending; do not claim it is live.

## OpenRouter preparation

- Owner requested preparing the next AI work while supplying API access later. Added OpenRouter Chat Completions adapter alongside Gemini/OpenAI; only explicit vendor/model:free allowed. Candidate meta/muse-ember-1.1:free remains untested against a live provider.
- Fixed host, no endpoint override/fallback, zero prompt/completion/request max price, parameter support required, privacy filter deny, bounded strict JSON draft and complete-response validation. Failure never switches to a paid model.
- Blank OPENROUTER_API_KEY appended locally only if absent; existing values preserved. No key printed, live calls, flags enabled, quota changes or new migration. Shared tenant/consent/idempotency pipeline retained. Studio synthetic loopback transport now tests the OpenRouter path.
- OpenRouter supports an optional server-only OPENROUTER_BACKUP_API_KEY. Failover is limited to 5xx/transport failures using the same free-only model/privacy/zero-price constraints; 402/429 do not switch accounts, preventing quota/spending bypass. Both local keys remain blank; no live provider calls were made.

- Validation: 73 automated tests, TypeScript, production build, formatting and synthetic browser campaign/admin/analytics flow passed. Browser AI generation used the OpenRouter adapter via loopback only; no external inference.

## Audience and campaign insights

- Owner requested a larger functional MVP slice. Added workspace Audience directory/detail and Campaign insights, backed by migration 9 (`202612110005_audience_insights.sql`). No hosted SQL, participant writes or real AI calls made.
- Audience groups recorded-consent responses using normalized self-reported contact text within a workspace; blank contacts stay separate, names alone do not merge. These are not verified identities. Search, fixed segments, tag filter, exact counts, 20-row pages and paginated campaign response history. Team notes/tags are writer-only, viewer read-only; private operation audit contains no note/contact text.
- Insights provides exact SQL response/review totals, 30 UTC daily counts, campaign performance (100 rows) and task snapshot completion by revision (200 rows). No fake visitor funnel, unique-user estimate, AI analysis or automatic verification. Historical response totals can exceed consent-only Audience totals.
- No new API keys/env required. New navigation fails into setup state until owner applies migration 9. Read docs/audience-insights.md for semantics, limitations and acceptance.

- Validation: 75 automated tests, production build (including TypeScript), formatting and full synthetic studio/admin/analytics/audience browser flow passed. Audience/insights layouts checked after content loaded at 320/390/768/1440; desktop insights and mobile audience screenshots inspected. No real participants or external provider writes.

## Campaign Operations and third social post

- Completed the next authorized MVP slice: UTC start/end windows, pause and bounded response cap, saved-draft readiness, separate draft copying with new task IDs and idempotent copy request. Migration 10 needed; no hosted changes performed. Request-time publication visibility uses the explicitly published snapshot, not cron or automatic publication of later edits.
- SQL rechecks tenant/writer permissions, locks intake writes/submissions, validates dates/caps and preserves identical successful response retries after closing intake. Public pages show paused/ended/full notices. No responses, schedule or AI usage copied; 25-campaign cap retained.
- Owner also requested the third social post for Dec 11 plus platform-specific graphics and a clear product description/roadmap. Added marketing/2026-12-11-product-vision with 5 compositions (X, TG, IG 4:5, optional 3:4, Story), PNG/JPG and editable SVG exports generated locally from approved brand/art/fonts, captions and format references. If manifesto was already posted that day, recommend Story only and third feed/channel post Dec 12. No social publishing performed.
- Added docs/product-overview.uk.md with professional/plain-language explanations, intended audiences, actual code readiness and phased roadmap. Real AI remains off pending key/approval/pilot; no claim that all future modules are live.

- Validation: 78 automated tests, TypeScript/production build, formatting and synthetic browser studio/audience/admin/analytics/operations checks passed. Operations cover future visibility, paused/ended/full public states, viewer denial, UTC controls, copy redirect and 320/390/768/1440. Five marketing compositions were rendered to PNG/JPG plus editable SVG, dimension/text bounds checked and representative X/feed/Story images visually inspected. No real AI calls, participant writes, hosted migrations or social publishing.

## 2026-12-12 - OpenRouter local pilot and application handoff

- Owner reports an OpenRouter key is now configured in ignored `.env.local`, with `AI_PROVIDER=openrouter`, `AI_MODEL=meta/muse-ember-1.1:free`, and local global AI/context flags enabled. The key value was not printed or committed. Backup key is optional and blank. Vercel AI environment and hosted migration status are unknown.
- Owner saw the workspace AI draft disabled notice. Local global configuration is present; the feature still depends on workspace `ai_campaigns=true`, a plan with positive AI request units, and migration `202612110003_ai_draft_requests.sql`. Updated the UI to explain the disabled gate and provider label. No real model call or hosted DB change performed.
- Added detailed English/Ukrainian app navigation guides and root `GEMINI.md` handoff. Updated README/AGENTS/AI docs to reflect active `.com`, current local AI configuration, migration uncertainty, and secure test boundaries.
- Validation: OpenRouter provider tests (13), TypeScript, production build, and formatting passed. Tests use synthetic fetch only; no external inference.

## 2026-12-12 - Campaign Builder interface

- Redesigned the campaign-generation panel as a gradient-framed Actmodo Campaign Builder card with responsive spacing, Sparkles icon, accessible focus states, reduced-motion behavior, clearer field/action labels, and neutral provider wording. No OpenRouter branding remains in app/components UI.
- Preserved the server action, schema, request id, consent gate, quota reservation, single-attempt behavior and response handling. Consent still clearly covers project details and saved-source excerpts sent to an external AI provider, excluding participant responses.
- Updated the isolated browser smoke test for new selectors and confirmed it generates one saved draft via the synthetic loopback provider only.
- Validation: 13 provider tests + 2 campaign-studio tests, full synthetic studio browser flow, TypeScript, production build and Prettier passed. No real model call or production database writes.

## 2026-12-12 - Campaign Builder validation feedback

- Replaced the generic server-side form validation response with field-specific guidance for project, attempt ID, title, handle, goal and consent. This keeps server validation and all AI/backend behavior unchanged while identifying which submitted value failed.
- Validation: isolated synthetic studio browser flow passes and creates one draft through the mocked local provider only. TypeScript/build verification is in progress; no external inference or production writes.
- Added a live, accessible `current / 500 characters` counter below Campaign goal so users can see the length limit while editing.
- Clarified 429 handling after the owner showed zero activity in the provider dashboard: normalized `limit_source` and retry timing now distinguish free-tier limits from upstream model capacity without forwarding raw provider error text. Fallback/retries remain disabled.

## Public search visibility (2026-12-12)

Owner confirmed Google Search Console DNS verification. The public campaign management page and sitemap entry are implemented locally. After deploy, submit the sitemap and inspect the homepage and campaign page in Search Console.

Public Solutions navigation now connects campaign management, testnet feedback, community onboarding, campaign analytics, and separate Galxe Quest and Zealy comparisons. All six routes are in the sitemap. Verify production after deployment.

Solutions design update: homepage and six public guides share an icon-based disclosure menu. The guide catalog uses scroll-snap cards with touch and arrow controls. Guide artwork uses approved product screenshots with sample data. Production build passed locally.

Winter public-site polish: responsive Solutions menu uses lime icon containers and contrasting hover states. Product screenshots are displayed larger. A decorative, pointer-transparent snowfall overlay is enabled on public pages and disabled for reduced motion.

Solution artwork now uses native 4x browser captures of the synthetic workspace, displayed losslessly. Snow uses branched crystals and lateral drift on public pages.

Winter wordmarks: public landing header/footer and Solutions headers use approved Santa SVGs from src/winter-logos with proportional seasonal sizing. Switch WINTER_BRANDING in lib/brand.ts off at season end.

Responsive `/app` workspace chooser: action buttons stack vertically at `<= 850px` for mobile and tablet screens.

## 2026-12-12 — P0 verified, P1 diagnostics, P2 deeper Insights analytics

- P0: Owner applied migration 12 (`202612120002_admin_account_controls.sql`) and completed the missing migration 6 columns + migration 9 (`audience_insights`) + migration 13 (`insights_analytics`). Read-only `npm run check:mvp` and `mvp_readiness()` now PASS across all checks (`schema_version: 13`, every readiness flag `true`).
- P1: Added safe non-leaky AI provider error classification (`auth`, `payment`, `model_or_params`, `timeout`, `upstream`) in `lib/ai/http-provider.ts` and `lib/application/ai-actions.ts` without exposing raw provider text, retrying, or failing over on 402/429. Owner verified a real AI Campaign Builder draft generation end-to-end.
- P2: Implemented migration 13 (`202612120003_insights_analytics.sql`) with `workspace_campaign_insights_filtered`, UTC date presets/custom ranges (max 365d), campaign filter, period-over-period comparison, per-task review-status breakdown, and role-checked filtered CSV export (`/app/w/[workspaceId]/insights/export`) with graceful fallback. 85 Playwright tests (including PGlite migration 13), TypeScript and production build pass locally; migration 13 is now live on hosted Supabase (`insights_analytics: true`).
- P2.5 (Honest Task Outcomes + Campaign Page Customizer):
  - Honest task outcomes (`Done` / `Got stuck` with inline blocker note / `Skip`, migration 14 `202612120004_task_outcomes.sql`) verified end-to-end by owner and pushed (`475abf5`).
  - Campaign Page Customizer & 5 Web3 Themes implemented locally (migration 15 `202612120005_campaign_themes.sql`): 5 presets (`Clean Light`, `Dark Protocol`, `Soft Glass`, `Bold Acid`, `Warm Editorial`), custom colors/fonts/radius/surface with Contrast Guard, Hero banner (gradient, HTTPS image, or direct PNG/JPEG/WebP upload), Quick Links, Info Callout, Mini FAQ, Custom Thank-You Screen with CTA, and Workspace Brand Kit. Final P2.5 polish applied (internal `goal` never exposed publicly, improved dark-theme muted contrast `#b8c4d6`, accurate `16:5` banner label).
- P2.6 (Interactive Campaign Engine): Implemented locally (migration 16 `202612130001_interactive_blocks.sql`): typed `quiz` (auto-check), `poll` (single-choice vote), and `rating` (1–5 / 1–10 scale) blocks with `campaign_tasks.config` JSONB, automatic Workspace Brand Kit inheritance on new campaigns, live Participant Progress Bar + localStorage progress resume, and AI interactive block generation. 91 Playwright/PGlite tests (through migration 16), TypeScript and production build pass locally; awaiting owner testing and hosted migration 16 apply.

## 13 December 2026 ? Agent context reconciliation

Reviewed owner-supplied ChatGPT/Gemini discussions against commits 475abf5, 998ad3b and 5366a62. Updated docs/AGENT-HANDOFF.md with implemented P2.5 scope, owner-reported Gemini use, pending hosted checks, intro privacy discrepancy and proposed P2.6/P2.6b scope. External service and competitor claims remain unverified in this review.

## 2026-12-13 ? Documentation audit after c08e24d

Compared the owner-supplied Gemini discussion with Git history and code. P2.6 had been recorded, but handoff/roadmap still called it proposed. Updated these plus AGENTS.md, GEMINI.md and AI drafting documentation. Recorded rich text, task links, 2000-character goal, 25-task cap, failed-unit refunds, UTC picker/countdown, banner limits and draft recovery. Custom workspace picker/root-scrollbar changes are uncommitted; top-progress work is also present. Hosted SQL status and production QA remain unverified. No application code changed or checks rerun in this documentation audit.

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

Terms closure wording clarified: requests made by email may require confirmation through the account email.

## 2026-12-14 — Marketing demonstration

Git confirms 0d459b7 includes Refine with AI, evidence blocks and block insights. Participant-profile work is uncommitted and in progress. Prepared marketing/2026-12-14-feedback with platform PNGs, editable render source, English copy, audience-development plan and Reel storyboard. The real Got stuck component was captured at 3x using synthetic loopback data. No social posts or outreach were sent; production acceptance was not checked.

## 2026-12-14 — Orbit product film

The isolated actmodo-orbit-film Docker stack runs real Auth, mail, Postgres/PostgREST and Storage with migrations through participant profile. Orbit Demo's author is an approved early-access workspace owner. A separate local operator set a 30-unit AI override in /app/admin. Three free-provider requests failed and consumed zero units. The edited demonstration uses an explicitly labeled Testnet exploration scenario, a custom uploaded hero, a published snapshot and one actual local participant response. The marketing sources, capture ledger, audio and renders live under marketing/product-launch-film. The outstanding shot is a successful provider completion. No production writes or social publication.

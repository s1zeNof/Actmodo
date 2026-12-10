# Current state

Updated: 2026-12-11 (Europe/Kyiv).

## Owner-approved scope and infrastructure

- Owner supplied Supabase project ref wcekxmdvmtnuevgydyvf; project URL https://wcekxmdvmtnuevgydyvf.supabase.co. The project-scoped Supabase MCP server was added to local Codex and CLI OAuth login succeeded. Its tools have not appeared in the current running session yet; no hosted migrations/auth settings were changed by this setup.
- Owner reports Google, Discord and email configured in Supabase. Login now supports all three through shared PKCE/getUser/Early Access verification. Provider secrets remain in Supabase. Real provider consent/linking is not verified by local tests.

- Phase 2 Application Foundation is now authorized. The prior /app prohibition is superseded.
- Approved landing, current logo, animations and scroll header must remain unchanged.
- Marketing framework: ACT — Activate. Create. Transform. Main slogan: Don't wait. Just ACT.
- Source: https://github.com/s1zeNof/Actmodo, main. Local: D:/My IT Projects/Actmodo.
- Live landing: https://www.actmodo.xyz on Vercel. xyz DNS/mail at Hostinger; hello@actmodo.xyz unchanged.
- actmodo.com order pending IONOS review. No premature domain/redirect changes.
- Brevo list/attributes/Production variables configured per owner; authentication and real waitlist test still pending. No production test contacts authorized.
- Official X and Telegram channel created. Instagram setup ongoing. No account URLs/handles supplied; none guessed.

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
- Paid AI provider interface remains disabled (`ai_request_limit = 0`; `getCampaignProvider()` rejects calls); local `buildStructuredDraft` composes template drafts from saved project context without external API calls.
- Landing header CSS fix: `.logo.logo-switch` now uses `display: inline-grid` in `app/globals.css` so desktop nav centering, scroll logo crossfade and mobile header layout stay aligned.

## Marketing materials

- Three X header candidates remain in marketing/x-profile, awaiting selection.
- marketing/launch-series contains three launch posts across four sizes, plus six reusable templates across four sizes: 12 campaign PNGs + 24 template previews with editable SVGs, content JSON, renderer, exact logo, fonts/licenses and original supporting art.
- Gallery: marketing/launch-series/index.html. Owner reports posting introduction materials on Dec 9; nothing posted/uploaded by the agent.

## Verification and next steps

TypeScript, production build, Prettier formatting check, 54 automated Playwright/PGlite tests (including foundation & campaigns RLS/publishing/anon-submission/budget checks) and local auth browser smoke (`npm run test:auth`) passed. Campaign Studio browser smoke (`npm run test:studio`) also passed on synthetic loopback data, including 320/390/768/1440 responsive checks, save/publish/participation and logo upload/removal. Local UI checks do not prove hosted Supabase authentication or delivery. Owner must apply any outstanding migrations in filename order (see docs/supabase-setup.md), keep public signup disabled, use approved confirmed accounts and configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ACCESS_MODE=invite-only` and `APP_AUTH_ORIGIN` before testing live auth and persistence. Keep production `APP_ACCESS_MODE` closed until hosted setup is verified. Final landing regression, local read-only preview and Vercel-mode closed-access smoke checks also passed; approved landing assets/styles were not changed in this follow-up. Next engineering slice: verify the Campaign Studio flow on hosted Supabase, then agree on provider/budget before connecting AI. Testnet/Growth remain future work.

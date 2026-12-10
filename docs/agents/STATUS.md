# Current state

Updated: 2026-12-09 (Europe/Kyiv).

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

## Application Foundation

- Separate /app shell and scoped application CSS; no marketing page edits.
- Closed-by-default access gate; Google/Discord/email PKCE flows, server-verified sessions and database Early Access approval grants. Unapproved sessions are locally signed out; cancellation/expired/error states are handled safely.
- Onboarding transaction creates profile/workspace/owner/first project. Projects, saved context notes/URLs, member roles, invitations/acceptance, workspace rename, real-data overview, activity, local search and user menu implemented.
- Campaigns slice implemented: workspace campaign list, local structured context-based draft & manual draft creation, task editor (reorder/edit/publish/archive), participant submissions view, public `/p/:workspaceSlug/:campaignSlug` participation/feedback route and atomic `reserve_ai_budget` SQL ledger.
- SQL migrations (`202612090001_foundation.sql` and `202612090002_campaigns.sql`) with multi-tenant RLS, narrow RPC writes, project/member/source/campaign limits, plans, disabled feature flags, audit/usage foundations. Embedded PostgreSQL tests exercise the real schema/permissions.
- No credentials supplied to configure hosted Supabase. Live auth/email/persistence not verified. See docs/supabase-setup.md for exact operator steps; .env.local only gains missing empty fields.
- /app/preview is a local-only read-only empty state, enabled with npm run dev:app. No simulated account, sample traction or writes. Forbidden on Vercel.
- Paid AI provider interface remains disabled (`ai_request_limit = 0`; `getCampaignProvider()` rejects calls); local `buildStructuredDraft` composes template drafts from saved project context without external API calls.
- Landing header CSS fix: `.logo.logo-switch` now uses `display: inline-grid` in `app/globals.css` so desktop nav centering, scroll logo crossfade and mobile header layout stay aligned.

## Marketing materials

- Three X header candidates remain in marketing/x-profile, awaiting selection.
- marketing/launch-series contains three launch posts across four sizes, plus six reusable templates across four sizes: 12 campaign PNGs + 24 template previews with editable SVGs, content JSON, renderer, exact logo, fonts/licenses and original supporting art.
- Gallery: marketing/launch-series/index.html. Nothing posted/uploaded to social accounts.

## Verification and next steps

TypeScript, production build, Prettier formatting check, 52 automated Playwright/PGlite tests (including foundation & campaigns RLS/publishing/anon-submission/budget checks) and local auth browser smoke (`npm run test:auth`) passed. Local UI checks do not prove hosted Supabase authentication or delivery. Owner must apply both migrations (`202612090001_foundation.sql` and `202612090002_campaigns.sql`) in Supabase, keep public signup disabled, provision approved confirmed accounts and add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ACCESS_MODE=invite-only` and `APP_AUTH_ORIGIN` before testing live auth and persistence. Keep production `APP_ACCESS_MODE` closed until hosted setup is verified. Next engineering slice: connect an approved AI provider behind the atomic `reserve_ai_budget` ledger and expand Testnet Lab / Growth Intelligence.

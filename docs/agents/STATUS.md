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
- SQL migration with multi-tenant RLS, narrow RPC writes, project/member/source limits, plans, disabled feature flags, audit/usage foundations. Embedded PostgreSQL tests exercise the real schema/permissions.
- No credentials supplied to configure hosted Supabase. Live auth/email/persistence not verified. See docs/supabase-setup.md for exact operator steps; .env.local only gains missing empty fields.
- /app/preview is a local-only read-only empty state, enabled with npm run dev:app. No simulated account, sample traction or writes. Forbidden on Vercel.
- AI provider interface is prepared but no provider can be selected/called; usage allowance is zero. Campaign/editor/publication/participants/feedback are not implemented yet.

## Marketing materials

- Three X header candidates remain in marketing/x-profile, awaiting selection.
- marketing/launch-series contains three launch posts across four sizes, plus six reusable templates across four sizes: 12 campaign PNGs + 24 template previews with editable SVGs, content JSON, renderer, exact logo, fonts/licenses and original supporting art.
- Gallery: marketing/launch-series/index.html. Nothing posted/uploaded to social accounts.

## Verification and next steps

TypeScript/build/formatting and 40 automated tests passed, including real PostgreSQL migration/security checks. Local preview/browser and simulated Vercel closed-mode checks passed; landing regression passed unchanged. Marketing audit verified 12 campaign + 24 template previews with editable SVGs. Local UI checks do not prove hosted Supabase authentication. Owner must configure the Free project, run migration, disable public signup, provision approved confirmed accounts and add publishable variables before testing actual persistence. Keep production APP_ACCESS_MODE closed until that setup is reviewed. Next engineering slice: provider-independent campaign draft -> editor -> controlled publication -> participation/feedback, with atomic AI budgets before any paid call.

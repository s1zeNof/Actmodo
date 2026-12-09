# Architecture

Next.js App Router, TypeScript, Tailwind, Framer Motion, Lucide and Radix/CVA. Node 22.x, npm lockfile. Read installed Next.js guides.

## Marketing site

app/page.tsx + components/landing.tsx + app/globals.css remain unchanged. lib/site-config.ts and lib/site.ts centralize canonical/public URLs; lib/brand.ts owns contact email. Existing server Brevo waitlist is separate from application authentication. No domain migration or production contact tests were performed.

## Private application

- app/app layout: scoped CSS, private metadata, dynamic pages and real loading/error boundaries.
- lib/application/config.ts: closed/invite-only config, non-service-role key validation, trusted auth origin and local-only preview gate.
- lib/supabase/server.ts: server-only publishable-key SSR client with user cookies. proxy.ts refreshes only /app and /auth; authorization remains in pages/actions/RLS.
- lib/application/data.ts: request-scoped requireUser/requireWorkspace, validated Supabase user and private Early Access grant, tenant-filtered data.
- lib/application/actions.ts: Zod-validated mutations through authorized DB RPCs; no service-role client, no user-selected tenant trust.
- lib/application/validation.ts/modules.ts: typed input boundaries and unreleased module registry.
- components/application: shell, onboarding/action forms, dashboard, knowledge and honest empty states.
- lib/application/auth-flow.ts and /auth/callback: shared email/Google/Discord PKCE, getUser and explicit Early Access approval. Strict provider/authorize URL checks, local sign-out on denial, fixed retry destinations. No arbitrary redirects.
- components/application/social-sign-in.tsx: provider pending/error states and local vector icons. scripts/test-auth-local.cjs runs loopback-only auth browser fixtures, with no real providers/accounts/email.
- supabase/migrations: profiles, workspaces, memberships, projects, knowledge, invitations, plans, flags, usage and audit. RLS plus narrow fixed-search-path security-definer RPCs. No API access to private allowlist.
- lib/ai/provider.ts: provider-independent draft contract; current factory always rejects, preventing paid requests.
- PGlite tests execute PostgreSQL migration with synthetic auth fixtures and roles. Browser preview smoke tests require no external accounts.

Route map and security/technical-debt details: docs/application-foundation.md. Owner setup: docs/supabase-setup.md. Domain/auth migration: docs/domains.md.

## Creative assets

marketing/launch-series/content.json + render.cjs are reusable campaign source. Supporting illustrations are generated with built-in image_gen; exact logo/font/text composition is editable SVG. Renderer creates 36 verified PNG/SVG pairs and local gallery. Fonts carry OFL licenses. Raw src/mockups remains ignored because of private screenshots. Marketing files do not alter site styling.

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
- supabase/migrations: `202612090001_foundation.sql` (profiles, workspaces, memberships, projects, knowledge, invitations, plans, flags, usage, audit) and `202612090002_campaigns.sql` (campaigns, campaign_tasks, campaign_submissions, atomic `reserve_ai_budget`, and narrow anon-callable `get_published_campaign` / `submit_campaign_entry` RPCs). No direct anon table access.
- app/p/[workspaceSlug]/[campaignSlug]: public participant page for published campaigns only, using scoped `app/p/campaign.css` and `supabasePublic()` publishable-key RPC client.
- lib/ai/provider.ts: provider-independent draft contract (paid factory still rejects) plus deterministic `buildStructuredDraft` grounded in saved project context.
- PGlite tests execute PostgreSQL migration with synthetic auth fixtures and roles. Browser preview smoke tests require no external accounts.

Route map and security/technical-debt details: docs/application-foundation.md. Owner setup: docs/supabase-setup.md. Domain/auth migration: docs/domains.md.

## Creative assets

marketing/launch-series/content.json + render.cjs are reusable campaign source. Supporting illustrations are generated with built-in image_gen; exact logo/font/text composition is editable SVG. Renderer creates 36 verified PNG/SVG pairs and local gallery. Fonts carry OFL licenses. Raw src/mockups remains ignored because of private screenshots. Marketing files do not alter site styling.

## Campaign Studio and branding (2026-12-11)

- `lib/application/campaign-templates.ts`: typed scenario catalog and deterministic project-context draft construction; no external AI request.
- `components/application/campaign-presentation.tsx`: shared public/preview intro and task rendering; preview disables participation and is not a public draft endpoint.
- `202612100001_campaign_studio.sql`: replaces campaign RPCs with separate published snapshot/slug/revision, embeds revision/task context in new submissions, and adds narrow response-review writes. Pre-existing responses receive best-available migration-time context and revision 0; exact historical task text cannot be recovered.
- `202612100002_workspace_logos.sql`: Supabase-managed storage schema required; public brand-image bucket, workspace-prefix owner/admin insert/read/delete policies, no update/upsert grants. Application uploads unique object paths, sets pointer via RPC and removes previous object after success. An interrupted/concurrent upload can leave an unreferenced object; future maintenance can clean these. Never delete storage metadata using SQL.
- Server `logo-image.ts` uses Sharp at runtime: 2 MB input, 16M pixel decode limit, raster formats only, orientation correction and re-encoding to <=512 px WebP. SVG uploads are rejected. Client receives public logo URLs computed from trusted Supabase origin, not arbitrary uploaded URLs.
- `scripts/test-studio-local.cjs` / fixture backend / browser smoke isolate network to loopback. Browser fixture checks exercise real Next actions/components; database authorization is verified separately by PGlite against all five migrations and a minimal Storage schema.

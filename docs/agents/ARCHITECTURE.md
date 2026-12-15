# Architecture

Next.js App Router, TypeScript, Tailwind, Framer Motion, Lucide and Radix/CVA. Node 22.x, npm lockfile. Read installed Next.js guides.

## Marketing site

The approved landing layout/styles remain unchanged; components/landing.tsx additionally emits allowlisted analytics events. lib/site-config.ts and lib/site.ts centralize canonical/public URLs; lib/brand.ts owns contact email. Existing server Brevo waitlist is separate from application authentication. No domain migration or production contact tests were performed.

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
- lib/ai/provider.ts: provider-independent draft contract; factory rejects unless all explicit global provider/sharing gates are enabled. Deterministic scenario drafts are separate from provider calls.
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
- `scripts/test-studio-local.cjs` / fixture backend / browser smoke isolate network to loopback. Browser fixture checks exercise real Next actions/components; database authorization is verified separately by PGlite against all eight migrations and a minimal Storage schema.

## MVP participation/release

`202612110002_mvp_participation.sql` replaces the public submission RPC with expected revision/request UUID/task-response JSON/consent arguments. Existing rows remain readable. Campaign row locking serializes public writes; identical request fingerprints replay the original ID, changed payloads conflict, stale revisions reject and limits apply even outside Next.js. This provides request idempotency, not person-level uniqueness.

`lib/application/responses.ts` owns status/page parsing and CSV encoding. Server data fetches exact counts and 20-row ranges; SQL RPCs provide authorized campaign/workspace aggregates. The `/app/w/:workspaceId/campaigns/:campaignId/export` route checks membership/role and campaign tenant, streams at most 10k filtered rows in 100-row batches and returns a private/no-store attachment. No public export route or browser/service-role client.

`mvp_readiness()` exposes only release flags; `scripts/check-mvp.cjs` makes read-only checks with a publishable key, never signs in or creates records. `docs/mvp-release.md` is the operator launch handoff; local fixture success cannot imply hosted release approval.

## Approval-gated AI drafting

`lib/ai/http-provider.ts` implements fixed-host Gemini generateContent/OpenAI Responses adapters with bounded context/output, timeout, no automatic retries and strict draft validation. `getCampaignProvider` now constructs an adapter only when global enable/sharing/provider/model/key gates pass; blank configuration still throws. `lib/application/ai-actions.ts` loads tenant-scoped project context and reserves a request before calling the provider. No participant data is included.

`202612110003_ai_draft_requests.sql` adds RLS-protected creator-bound generation attempts, workspace feature/quota gates and narrow begin/complete/fail RPCs. Failed attempts retain units; no refund/retry worker. The operator must approve and enable a specific workspace; migrations do not turn on features or raise plan allowances. `AiCampaignForm` remains unavailable until all gates pass and requires request-specific sharing consent. Real provider validation is still pending; docs/ai-drafting.md is the setup/limits record.

The studio harness explicitly supplies synthetic AI env and a NODE_OPTIONS preload only to the local child. `tests/fixtures/ai-fetch.cjs` redirects provider fetch to loopback and blocks other external fetches; it is not imported by production application code. No real provider key is used by these tests.

## Platform administration and public analytics

Migration 8 adds private administrator grants/events and narrow guarded RPCs. `lib/admin` repeats server authorization; `/app/admin` is independent of tenant roles, with existing-account access, workspace settings and moderation actions. No service-role client or automatic administrator grant. See docs/platform-admin.md.

`lib/analytics` centralizes public IDs, route/parameter allowlists and fixed traffic-channel attribution. The root consent component fetches a no-store runtime flag, loads one GTM script only after consent, and queues one explicit GA4 command per event. Private navigation unloads tracking. Dynamic public campaign IDs/query strings/field values are excluded from explicit payloads. Google container settings require operator review; analytics stays off by default and on previews. See docs/analytics.md.

## Waitlist administration

/app/admin/waitlist checks requirePlatformAdmin before fixed-host Brevo list GET. No-store server fetch, timeout, fixed list from env, bounded page size, minimized schema and generic errors; no new persistence, mutation or client API key. Canonical default is now www.actmodo.com after owner activation; contact email unchanged.

## OpenRouter adapter

http-provider.ts adds a fixed OpenRouter Chat Completions endpoint with bounded context/output and existing local schema checks. Configuration uses OPENROUTER_API_KEY and AI_PROVIDER=openrouter, validating vendor/model:free; optional OPENROUTER_BACKUP_API_KEY is a separately managed credential and not a model fallback. Only 5xx/transport failures trigger the backup; 402/429, invalid credentials/output, aborts/timeouts do not, preventing cross-account spending/rate-limit bypass. Both calls retain explicit schema, allow_fallbacks=false, data_collection=deny and zero max price. Response must contain one complete assistant answer for the same model. The existing AI action/atomic reservation/create-draft transaction remains unchanged.

## Audience and insights

Migration 9 adds private.audience_rows (no client grant), public.audience_annotations with tenant RLS/read-only table grants, authorized workspace_audience/detail/insights reads and annotate_audience writes. Server audience-data/actions reuse requireWorkspace; query/note normalization lives in lib/application/audience.ts. Contact keys include workspace ID; groups use only consented submissions. Notes are bounded, last-write-wins, shared with workspace readers, writer-only RPC. Insights counts all responses in SQL and groups task snapshots by revision. Routes are private/no-store/noindex under the existing app proxy; no external analytics/AI. See docs/audience-insights.md.

## Campaign Operations

Migration 10 adds campaign start/end/pause/limit and copy-request metadata. set_campaign_intake and duplicate_campaign are tenant/writer guarded; existing publish/get-public/submit functions enforce readiness and time/cap boundaries. SQL time gates are request-time, with write checks after the campaign lock. Client panel and actions reuse ActionForm/requireWorkspace, explicit UTC parsing and review confirmation. Existing public form renders closed states without participant writes. No background scheduler or service-role/API dependency.

## Account Profile & Identity Foundation (P2.7a — 2026-12-13)

- Reuses a single Supabase Auth account (`auth.users`) and `public.profiles` for both Workspace Users and future Participant mode (`P2.7b`).
- Migration 17 (`supabase/migrations/202612130002_account_profile.sql`) adds `username` (case-insensitive unique, reserved-word protected), `bio`, `language`, `timezone`, `avatar_path`, `profile_visibility` (`private` by default) and `updated_at`, plus a dedicated `user-avatars` Storage bucket (`512 KB` max WebP) scoped strictly to `auth.uid()` via `can_manage_user_avatar`.
- All profile writes execute through narrow `security definer` RPCs (`update_my_profile`, `set_my_avatar`) requiring `public.has_early_access()`; direct table writes remain denied by RLS so privileged tables/fields (`platform_admins`, `early_access`, `workspace_memberships`, AI quotas) cannot be mutated by users.
- `/app/profile` is workspace-independent and renders real workspace memberships, real Supabase Auth identities, email confirmation flow, password management, and global session sign-out without exposing demo data or unsafe cascading account deletion.

## Legal/Privacy, Refine with AI, P2.6b, Participant Profile & Referrals (Migrations 18–22 — 2026-12-13 – 2026-12-15)

- **Migration 18–19 (`202612130003_profile_languages.sql`, `202612130004_account_privacy.sql`):** Expands profile language allowlist to 11 languages (excluding Russian); adds `/privacy`, `/terms`, `GET /app/profile/export` (`export_my_personal_data`), `public.account_deletion_requests` with sole-owner blockers, and `/app/admin/deletion-requests`.
- **Migration 20 (`202612130005_refine_and_evidence.sql`):** Adds `proof` and `bug_report` task kinds, `begin_campaign_refinement` / `complete_campaign_refinement` with failed-attempt rate limiting, and `workspace_block_insights` SQL aggregation + `section=blocks` CSV export. Workspace logo pipeline (`lib/application/logo-image.ts`) safely rasterizes sanitized SVGs to `<=512px` WebP via Sharp (zero raw SVG serving).
- **Migration 21 (`202612140001_participant_profile.sql`):** Adds curated `interests` tags on `public.profiles`, optional signed-in `participant_user_id` stamping on `campaign_submissions`, RLS-protected `public.participant_campaign_progress`, debounced cross-device progress sync (`save_my_campaign_progress` / `get_my_campaign_progress`), and `get_my_participant_activity` powering **My campaigns & participation** on `/app/profile`.
- **Migration 22 (`202612140002_referral_program.sql`):** Adds `referral_code`, `referral_workspace_id`, and `referral_clicks` on `public.profiles`, RLS-protected `public.referrals` and idempotent `public.referral_rewards`, activation hook inside `public.set_campaign_status(..., 'published')`, `private.grant_workspace_ai_bonus` (one-time single-workspace AI bonus + audit log), public `/r/[code]` redirect setting HttpOnly `actmodo_ref` cookie, best-effort attribution in `/auth/callback`, **Invite & earn** (`#referrals`) in `/app/profile`, and read-only `admin_referral_overview()` in `/app/admin`. `mvp_readiness()` reports `schema_version: 22`.
- **Public social links (`components/social-links.tsx`):** Centralized accessible external link strip rendered in landing (`components/landing.tsx`) and legal (`components/legal-page.tsx`) footers without altering approved landing header/layout.

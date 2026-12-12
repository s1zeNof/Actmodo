# Actmodo

Approved landing: https://www.actmodo.com | Contact: hello@actmodo.xyz
Repository: https://github.com/s1zeNof/Actmodo
Preserve approved layout, logo, colors, typography, animations and header behavior.

## Phase 2 — Application Foundation

Sign-in now offers **Google, Discord and email links** at /app/login. Each uses Supabase PKCE and the same confirmed-session / private Early Access check. Keep public signup disabled and APP_ACCESS_MODE closed until application variables/schema/access grants are ready. Provider client secrets stay in Supabase; there are no new Google/Discord app environment variables. The application never bypasses RLS because of a successful provider login.

After a production build, `npm run test:auth` runs isolated loopback browser tests with synthetic local fixtures. It verifies provider redirects, PKCE cookies, email create_user:false, error/cancellation states and mobile layout. It does not contact hosted providers or send real email. See docs/supabase-setup.md for hosted callback settings and live verification boundaries.

Application development is now explicitly authorized. Read [application architecture](docs/application-foundation.md) and [exact Supabase setup instructions](docs/supabase-setup.md).

Implemented under /app: closed Early Access, Supabase SSR auth structure, onboarding, workspaces/projects, saved project notes/URLs, role-checked invitations, settings, campaign studio/operations, audience, insights and admin. The SQL migration/RLS and security tests are in supabase/ and tests/. Public registration stays closed. Marketing landing/waitlist are unchanged.

For local design review run `npm run dev:app`, then open http://127.0.0.1:3000/app/preview. This is an explicitly labeled empty-state preview, with no accounts/sample metrics or writes. It cannot run on Vercel. Real login at /app/login requires configured Supabase, APP_ACCESS_MODE=invite-only, a confirmed account and an operator-managed Early Access grant. APP_ACCESS_MODE blank/closed disables application access even if keys exist.

Never use service-role/secret Supabase keys. Production APP_AUTH_ORIGIN normally stays unset to inherit SITE_URL; local testing uses a configured HTTP localhost origin and exact allowed callback. Plans/limits are DB-enforced. Owner reports that local OpenRouter settings are configured; actual AI generation is still gated by workspace feature/allowance and has not yet been live-tested.

For a page-by-page description of current behavior and planned modules, read [Ukrainian app guide](docs/application-guide.uk.md) or [English app guide](docs/application-guide.en.md). Gemini handoff context is maintained in [GEMINI.md](GEMINI.md).

## Marketing creative kit

[Launch series gallery](marketing/launch-series/index.html) (generated locally), [editable kit instructions](marketing/launch-series/README.md), [marketing strategy](docs/marketing-strategy.md). Three posts have X/Telegram/Instagram feed/story exports plus six reusable rubric templates. Regenerate with `npm run marketing:render`. No social account changes/publication were made.

## Current infrastructure

Vercel deployment is live on https://www.actmodo.com. The apex .com redirects to www.actmodo.com; .xyz remains a legacy domain. Hostinger manages the legacy xyz DNS and the hello@actmodo.xyz mailbox.

Per owner: Brevo Free, Actmodo Waitlist list, four attributes, Contacts > All API key and Production variables are configured. Sender domain authentication is in progress. Live contact persistence has not been verified by an agent; never create production test contacts without explicit owner permission.

The owner confirms actmodo.com is the active product domain. Keep contact email at hello@actmodo.xyz. Canonical metadata defaults to https://www.actmodo.com.

## Local development and variables

Use Node.js 22.x and npm. Run `npm ci`, configure `.env.local`, then `npm run dev` and open http://127.0.0.1:3000. Production locally: `npm run build`, then `npm start`. Local application actions may still write to hosted Supabase based on `SUPABASE_URL`.

.env.local has been created with blank Brevo entries if missing. Never overwrite an existing file or print its values. Git ignores all .env files except the blank .env.example template.

| Variable               | Purpose                                                                       |
| ---------------------- | ----------------------------------------------------------------------------- |
| BREVO_API_KEY          | Required for contact persistence, server-only Brevo API v3 key                |
| BREVO_WAITLIST_LIST_ID | Required positive numeric ID of the dedicated list                            |
| SITE_URL               | Optional non-secret HTTPS primary origin; defaults to https://www.actmodo.com |

Never prefix Brevo variables with NEXT_PUBLIC_. Build requires no secrets. Without valid Brevo configuration the form returns 503, not false success; there is no disk fallback.
SITE_URL is resolved at build time for SEO; redeploy after changing it. Current production origin is https://www.actmodo.com.

For the owner's OpenRouter AI pilot, add these server-side values locally and in Vercel only when enabling the feature: `AI_PROVIDER=openrouter`, `AI_MODEL=meta/muse-ember-1.1:free`, `OPENROUTER_API_KEY`, `AI_CAMPAIGN_ENABLED=true`, and `AI_CONTEXT_SHARING_APPROVED=true`. `OPENROUTER_BACKUP_API_KEY` is optional. Gemini/OpenAI keys are not needed for this provider. Never use `NEXT_PUBLIC_` prefixes. See [AI setup](docs/ai-drafting.md) for workspace feature/quota gates and data sharing.

## Vercel

Framework Next.js; repository root; Node 22.x; branch main; install npm ci; build npm run build; default Next.js output (no static export).
Both Brevo variables are already configured in Production per owner. After pushing verify the automatic deployment. Preview should use a separate test list/key or no Brevo values. VERCEL_ENV disables preview indexing. Keep Deployment Protection enabled; robots is not access control.

## Brevo setup and read-only readiness

The existing required checkbox uses single opt-in. Server POST /api/waitlist upserts via /v3/contacts with updateEnabled and the configured list. Existing blacklist/unsubscribe status is not reset. Consent fields:

| Attribute               | Type    | Meaning                        |
| ----------------------- | ------- | ------------------------------ |
| ACTMODO_CONSENT         | Boolean | Explicit early-access consent  |
| ACTMODO_CONSENT_AT      | Text    | Latest ISO UTC timestamp       |
| ACTMODO_CONSENT_VERSION | Text    | early-access-v1                |
| ACTMODO_SOURCE          | Text    | Configured public waitlist URL |

These attributes must exist; Brevo may ignore unknown/mistyped attributes. Repeat submissions update latest consent, not an immutable audit trail. No confirmation email, double opt-in or welcome automation is sent by this integration.

After filling local credentials run `npm run check:waitlist`. This makes GET requests for list metadata and attribute definitions only. It never retrieves or changes contacts and never prints keys. Read-only checks cannot prove write access. Missing credentials produce an explicit configuration message.

Production secrets are not inspectable from page HTML. Agent checks use read-only pages and invalid input rejected before Brevo. Actual end-to-end persistence remains unverified until the owner permits a controlled submission. When permitted, use an owner-controlled email and inspect membership/consent fields in Brevo.

Finish sender hello@actmodo.xyz verification/domain authentication for future emails. This is separate from contact storage. Future campaigns need unsubscribe handling. Application code does not log contacts, API keys or provider error bodies. Provider/network failures show a retryable generic error. Configure a Vercel Firewall rate limit for POST /api/waitlist using your plan's capabilities before promotion; honeypot/input/origin checks are not distributed bot protection.

## Domains and future auth

Read [docs/domains.md](docs/domains.md). lib/site-config.ts validates SITE_URL; lib/site.ts exports SITE_URL, SITE_HOSTNAME, publicUrl(path) and origin validation. SEO metadata, canonical, Open Graph, sitemap, robots and Brevo source use this configuration. New public links and future auth callbacks must use publicUrl, never hardcoded hosts or request Host headers.

The default follows www.actmodo.com. Legacy xyz aliases remain allowed where configured. Local/protected-preview requests may use their exact own origin. Contact email is independent in lib/brand.ts. The social share image is domain-neutral.

Supabase PKCE callback is now implemented at /auth/callback with a trusted configured origin. Update Supabase callback allowlists and any APP_AUTH_ORIGIN override when migrating. Cookies cannot be assumed to transfer from xyz to com. See docs/supabase-setup.md.

Preserve Hostinger mailbox MX/SPF/DKIM/DMARC. Configure future .com DNS at its actual authoritative DNS provider using exact Vercel values. Do not assume Hostinger manages the IONOS domain. Do not reset xyz DNS or replace nameservers to connect the website. Do not add duplicate SPF policies.

## Brand assets

src/mockups contains local candidates, archives and an account screenshot and is ignored by Git. Only reviewed public/brand assets are published. The approved dark wordmark is used by default; only the compact scrolled header uses the lime variant on a dark background. The loop symbol provides the lime SVG, ICO and Apple icons. Other mockups are not inserted into the approved landing.

`npm run brand:icons` regenerates app/icon.svg, multi-resolution app/favicon.ico and app/apple-icon.png from public/brand/icon.svg. scripts/generate-og.cjs regenerates the domain-neutral social image against a local production server.

## Validation

```sh
npm run typecheck
npm test
npm run format:check
npm run build
npx playwright install chromium
# Separate terminal after build:
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100
# Then:
npm run test:smoke
```

Provider tests mock Brevo. Browser smoke mocks successful/failed submissions (never creates contacts), tests UI/mobile/SEO and icon endpoints. Screenshots/test artifacts are ignored. After deployment verify canonical, og:url, robots, sitemap, contact and HTTPS.

## Agent handoff and next tasks

Read AGENTS.md and [docs/agents/README.md](docs/agents/README.md). Update shared Markdown memory after meaningful work. Phase 2 supersedes the earlier /app prohibition. Next: owner configures Supabase and validates hosted sign-in/persistence, then validates the Campaign Studio flow described in [docs/campaign-studio.md](docs/campaign-studio.md). Keep public registration and paid AI disabled. Finish Brevo authentication/legal/social tasks separately. Migrate .com only after activation and owner approval.

## Official references

- https://vercel.com/docs/environment-variables
- https://vercel.com/docs/domains/working-with-domains/add-a-domain
- https://developers.brevo.com/reference/create-contact
- https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/

## Campaign Studio

Five editable campaign starters, live desktop/mobile preview, deliberate snapshot publishing and manual participant-response review are implemented. Workspace owners/admins can upload organization logos in onboarding or Settings. Paid AI generation is disabled.

Apply the follow-up migrations in [Supabase setup](docs/supabase-setup.md) after the foundation/campaign migrations. No additional environment variables are required. The logo bucket is public brand media with role-restricted writes. See [Campaign Studio](docs/campaign-studio.md) for exact behaviour and limitations.

`npm run test:studio` runs the production build against a loopback-only synthetic Supabase fixture. Build first (`npm run build`); ports 3110/3111 must be free. It never uses real accounts or production contacts.

## MVP release readiness

The invite-only campaign MVP now includes version-bound participant feedback/task evidence, explicit response-sharing consent, request idempotency and database limits, team response review/filter/pagination, SQL counts and protected CSV export. Apply the sixth migration before testing participation. Paid AI/public signup remain disabled.

Run `npm run check:mvp` for read-only deployment diagnostics. The complete rollout, acceptance flow, limits and unresolved hosted launch requirements are in [docs/mvp-release.md](docs/mvp-release.md). Passing local tests is not evidence that the hosted MVP is launched.

The original Phase 2 MVP includes real AI generation. Gemini/OpenAI adapters and the seventh, disabled-by-default pipeline migration are prepared. Enablement requires explicit provider/model/sharing/budget approval, server-only AI variables, a workspace feature and a nonzero request allowance; no real AI call has been made. See [docs/ai-drafting.md](docs/ai-drafting.md). `check:mvp` includes AI configuration; `check:mvp -- --campaign-only` checks a manual pilot without calling a model.

## Platform administration and analytics

`/app/admin` provides guarded platform counts, existing-account Early Access management, workspace plan/feature controls, campaign moderation and an administrative audit. Apply the eighth migration and explicitly grant the existing confirmed operator account using [Platform admin setup](docs/platform-admin.md). Workspace roles do not grant platform access.

GA4 `G-9CCP5BRBPP` / GTM `GTM-5J853CM3` integration includes consent preferences and explicit public-page/navigation/interaction/conversion events. It stays disabled by default and on Vercel previews. Review Google automatic/user-provided-data settings, then set `ANALYTICS_ENABLED=true` in Production and redeploy; see [Analytics activation and verification](docs/analytics.md). Private application/auth/admin routes are excluded. Actual Google delivery and hosted admin bootstrap remain owner acceptance steps.

## Active domain and waitlist administration

The owner confirms actmodo.com is active; its apex redirects to https://www.actmodo.com. Code defaults to that canonical origin. Update any old Production `SITE_URL` and `APP_AUTH_ORIGIN`, Supabase Site URL/redirect allowlists and redeploy; mailbox remains hello@actmodo.xyz. See [domain checklist](docs/domains.md).

Platform administrators can open `/app/admin/waitlist` to read the configured Brevo list (20/page), without exports, emails or automatic beta approval. Existing server-only Brevo credentials are reused; Contacts read permission is required. Contact creation timestamps are not necessarily list-join dates. No migration is needed for this addition.

For a concrete Senzo Crypto Lab beta workflow and remaining milestones, see [beta test guide](docs/beta-test-guide.md).

## OpenRouter preparation

AI Campaign Builder supports OpenRouter using an explicit `vendor/model:free`, zero-price routing, and server-only credentials. An optional `OPENROUTER_BACKUP_API_KEY` only covers 5xx/network failure; it never bypasses 402/429 limits or adds guaranteed capacity. No paid model fallback is allowed. Provider/model/approval flags and workspace feature/quota are also required. See [AI setup](docs/ai-drafting.md#openrouter-free-only-pilot-owner-configured-locally-no-live-call-verified). Migration `202612110003_ai_draft_requests.sql` is required for real generation; hosted application status is unknown until owner confirms it.

## Audience and campaign insights

Workspace navigation now includes Audience (self-reported contact groups, history, search, segments, team notes/tags) and Insights (response/review totals, 30-day UTC activity, campaign performance, task completion by published revision). Apply migration 9, `202612110005_audience_insights.sql`, after the previous eight; no new API or env setting. See [setup and measurement semantics](docs/audience-insights.md). Contact groups are not verified users; response rates are not visitor conversion.

## Campaign Operations

Campaign editor now includes saved-draft launch checks, UTC start/end windows, response pause/limits and idempotent duplication into a separate draft. Apply migration 10, `202612110006_campaign_operations.sql`, after the prior nine. Scheduling gates the already-published snapshot at request time; no cron or extra API is required. Read [behavior and acceptance](docs/campaign-operations.md).

Third-post artwork/captions: [Product Vision materials](marketing/2026-12-11-product-vision/README.md). Ukrainian product explanation/roadmap: [project overview](docs/product-overview.uk.md). Nothing was posted to social accounts by the agent.

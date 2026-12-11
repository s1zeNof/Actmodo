# Decisions

## Current Phase 2 authorization (supersedes earlier scope restrictions)

- Owner requested Google/Discord OAuth and email after enabling providers in Supabase. All use PKCE and the same access grant/RLS checks. Keep public signup disabled and provider secrets outside the app. Automated tests must not create real accounts/emails.

- Owner explicitly authorized Application Foundation under /app. Keep approved landing/logo/header/waitlist and production domain unchanged.
- Supabase Free is the proposed/implemented backend adapter; account/project setup is owner-controlled. No paid AI or billing integration.
- Use confirmed existing accounts, disabled public signup, private DB approval grants and invite-only mode. Default mode stays closed; local design preview never runs on Vercel.
- Tenant reads use user sessions and RLS. Writes use narrowly authorized transactional RPCs; no service-role client. Plans and usage tables cannot be altered by ordinary members/admins.
- Workspaces/projects/shared context foundation is implemented. Campaign drafting/publishing/participation and Campaign Studio are now authorized follow-up work; hosted verification is separate.
- Owner reports X and Telegram created; Instagram is being configured. Prepare local editable assets, never publish/guess profile handles.
- Keep ACT — Activate. Create. Transform. as the campaign framework; distinguish product vision from live capabilities.

Earlier entries below are historical and do not override this authorization.

- 2026-12-09: Owner approved ACT — Activate. Create. Transform. as the marketing framework; primary slogan remains Don't wait. Just ACT. See docs/marketing-strategy.md. X banner proposals do not constitute final logo approval or permission to publish.

- 2026-12-09: Landing visually approved; preserve design and motion. Only requested deployment/contact/SEO changes in this stage.
- Domain actmodo.xyz, contact hello@actmodo.xyz, registrar/DNS Hostinger, hosting Vercel, repository GitHub main.
- No filesystem fallback for waitlist: Brevo owns persistent contacts. Failures remain failures in the UI.
- Credentials server-only; no NEXT_PUBLIC secrets, personal data in Git or application logs.
- Single opt-in via existing checkbox. No email delivery or double-opt-in claims without separate setup.
- Planned modules/pricing remain labeled as concepts; no fabricated customers.
- /app follows deployment, waitlist and social setup. Do not expand deployment work into SaaS development silently.

## Domain readiness update

- Current live URL is www.actmodo.xyz (apex redirects there); default canonical now follows this destination.
- Intended future primary is actmodo.com, but IONOS review is pending. Do not switch SITE_URL or redirect traffic before activation, Vercel HTTPS readiness and owner approval.
- SITE_URL controls web origin independently from hello@actmodo.xyz. Use shared publicUrl for new absolute links/future callbacks; no hardcoded production hostnames in new features.
- No production contacts may be created for tests without explicit permission. Owner reports Brevo infrastructure configured; sender authentication remains pending.
- Use supplied dark wordmark/loop icons provisionally; preserve other landing styles. Do not upload raw mockups, archives or Brevo account screenshots.
- /app remains explicitly out of scope for this task.

## 2026-12-11 - Campaign Studio scope

- Owner accepted continuation after competitor review: organization logo, scenario starters, live preview, deliberate publish and participant response review.
- Templates define editable campaign structures. Do not market deterministic templates as model-generated AI.
- Keep one shared public renderer and snapshot-based publication. Do not run arbitrary customer code or add decorative Files/Terminal/Map tabs without working backend capabilities.
- Logo bucket is public brand media; writes require workspace owner/admin. Private files must use a different private bucket.
- No provider API, paid credits or broad model catalog enabled in this slice.

## MVP launch preparation

- Continue toward an invite-only campaign MVP. Keep paid AI, billing, public account signup and unimplemented verification/reward capabilities out of launch claims.
- Public participation must bind to a published revision, record explicit response-sharing consent and resist duplicate request retries. Database boundaries apply to direct anonymous RPC callers as well as the Next form.
- Launch evidence must distinguish code/local checks from hosted migrations, Production configuration, actual provider delivery and the owner acceptance flow. See docs/mvp-release.md.

- The original Phase 2 brief requires AI-generated campaigns, so deterministic templates alone are a manual pilot, not the full stated MVP. Prepare provider-independent adapters now, but do not choose a provider/model, send real project context or enable paid use by inference from "continue". Owner provider/sharing/budget choice is pending. All flags and workspace allowances stay disabled by default.

## Platform administration and analytics ? December 11

- Owner authorized administration and Google analytics, then confirmed GA4 G-9CCP5BRBPP for GTM-5J853CM3. Platform administration requires a separate operator-created role and confirmed Early Access, never tenant owner status alone.
- Use real SQL platform counts and auditable narrow mutations. Do not fabricate GA4 metrics or expose secrets/participant feedback in admin integration cards.
- Track public pages only after consent with sanitized explicit events; no private app/auth/admin tracking. Keep deployment flag off until Google automatic/user-provided-data settings are reviewed. Static container flags do not prove data transmission. One GA4 event command per event; no duplicate forwarding tag.

## Active domain and waitlist directory

Owner confirms .com activation and working hosted admin. Use observed final www.actmodo.com as default canonical; update deployment overrides separately, preserve hello@actmodo.xyz. Waitlist is a separate Brevo audience, not an Auth/Early Access account list. Only platform admins may read it; do not automatically grant beta access or send mail.

## OpenRouter free pilot

Prepare an additional provider adapter, not replacement of the existing architecture. Owner will supply API later. Accept explicit free-variant model only; block automatic routers and paid variants. Require schema, privacy-compatible zero-price routing; if unavailable, return a safe failure. Do not interpret local mocks as proof of real quality, delivery or retention policy.

## Audience and results operations

Use existing campaign responses for the next substantial MVP slice. Contact identity remains unverified; do not market grouped contact text as verified people or merge by display name. Notes/tags remain tenant-private and do not authorize marketing. Distinguish response completion from visitor conversion, separate task revisions, compute aggregates in SQL and show empty/setup states honestly. Full Growth Intelligence/verification/rewards remain future modules.

## Campaign window and copy semantics

Use request-time UTC availability around an explicitly published saved snapshot; no cron dependency or automatic publication of edited drafts. Keep ended/paused/full public briefs readable but block new submissions in SQL. Recover an identical successful request replay before intake checks. Copies are new manual drafts with regenerated tasks, no participant/publication/schedule/AI request data, existing plan cap and scoped idempotency. See docs/campaign-operations.md.

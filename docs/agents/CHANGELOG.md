# Changelog

## 2026-12-14 - Public footer social links & Dark-theme outcome contrast fix

- Add official social channel links (`components/social-links.tsx`: X, Telegram, Instagram, Threads) with accessible `aria-label`, visible focus states, and `target="_blank" rel="noopener noreferrer"` to the public landing footer (`components/landing.tsx`, replacing the "Social channels coming soon" placeholder) and legal footer (`components/legal-page.tsx`), plus `tests/social-links.spec.ts`.
- Fix Dark-theme (`Dark Protocol`) contrast on `.p-task-card.outcome-done`, `.outcome-stuck`, `.outcome-skipped`, and `.p-stuck-note textarea` using `color-mix` against theme CSS variables in `app/p/campaign.css`, and restore `·` separator glyphs in legal footers.

## 2026-12-14 - P2.7c Referral Program & AI Unit Rewards

- Add migration 22 (`202612140002_referral_program.sql`): add `referral_code`, `referral_workspace_id`, `referral_clicks` on `public.profiles`; create RLS-protected `public.referrals` and idempotent `public.referral_rewards` tables; enforce anti-abuse and activation-gated one-time AI unit bonuses (`+5` referrer / `+3` welcome / `+10` at 3 / `+20` at 5) inside `set_campaign_status(..., 'published')`; add referral RPCs and bump `mvp_readiness()` to `schema_version: 22`.
- Add public `/r/[code]` redirect handler with HttpOnly `actmodo_ref` cookie and best-effort attribution inside `/auth/callback`.
- Add **Invite & earn** (`#referrals`) dashboard in `/app/profile` (copyable link, real metrics, milestone bars, owned reward destination workspace selector, reward history, manual code claim), referral cookie notices in `/app/login` and `/app/onboarding`, read-only referral overview in `/app/admin`, and `tests/referral-program.spec.ts`.

## 2026-12-14 - P2.7b Participant Profile, My Campaigns & Cross-Device Progress

- Add migration 21 (`202612140001_participant_profile.sql`): add `interests` array to `public.profiles`, add optional `participant_user_id` to `public.campaign_submissions`, add RLS-protected `participant_campaign_progress` table, cross-device progress RPCs (`save_my_campaign_progress`, `get_my_campaign_progress`), `get_my_participant_activity`, and bump `mvp_readiness()` to `schema_version: 21`.
- Wire signed-in cross-device progress sync (800ms debounce) and automatic participant submission attribution on `/p/[workspaceSlug]/[campaignSlug]` while keeping anonymous public participation unchanged.
- Add **My campaigns & participation** section (real stats, In-progress resume list, Completed history) and **Interests & expertise** picker to `/app/profile`, plus `tests/participant-profile.spec.ts`.

## 2026-12-13 - Refine with AI and P2.6b Evidence Blocks & Block-level Insights

- Add migration 20 (`202612130005_refine_and_evidence.sql`): expand `campaign_tasks.kind` with `proof` and `bug_report`, add failed-attempt rate guard to AI generation/refinement, add `begin_campaign_refinement` / `complete_campaign_refinement`, add `workspace_block_insights` SQL RPC, and bump `mvp_readiness()` to `schema_version: 20`.
- Add `Refine with AI` panel (`components/application/ai-refine-panel.tsx` + `refineCampaignDraft` action) in Campaign Editor with quick prompts, explicit consent, 1-click Undo, draft-only updates and automatic unit refunds on provider error.
- Add interactive `Proof of Action` (`url` / `tx_hash` / `text`) and structured `Bug Report` (`low`/`medium`/`high`/`critical` severity + repro steps + optional link + `No bugs found`) blocks across editor, Live Preview, public `/p/...` form, and AI generation/refinement schemas.
- Add Block-level Insights cards on `/app/w/[workspaceId]/insights` and formula-safe `Export blocks CSV` (`section=blocks`), plus `tests/refine-and-blocks.spec.ts`.

## 2026-12-13 - P2.7a Account Profile & Identity Foundation

- Add migration 17 (`supabase/migrations/202612130002_account_profile.sql`): extend `public.profiles` (`username`, `bio`, `language`, `timezone`, `avatar_path`, `profile_visibility`), add `user-avatars` Storage bucket with user-scoped RLS, add narrow `update_my_profile` and `set_my_avatar` RPCs, and update `mvp_readiness()` to `schema_version: 17`.
- Add `/app/profile` page (`app/app/profile/page.tsx`, `components/application/profile-view.tsx`, `lib/application/profile-actions.ts`, `lib/application/profile-validation.ts`) with Overview, Personal Information, avatar upload/remove (compressed to `256×256` WebP), real My Workspaces + roles, real Connected Accounts, Preferences, and Security & Privacy (email verification change, password update, sign out current/all sessions).
- Upgrade `AppShell` sidebar & topbar account menus with real user avatar and direct profile/settings/workspaces links; add `My profile` link to `/app`.
- Add `tests/account-profile.spec.ts` covering validation, avatar compression and PGlite Migration 17 isolation/security (**94/94** tests pass).

## 2026-12-13 - P2.6 Interactive Campaign Engine, Rich Text, Task Buttons & Studio UX

- Add migration 16 (`202612130001_interactive_blocks.sql`): typed `quiz`, `poll` and `rating` blocks (`config` JSONB), automatic Workspace Brand Kit inheritance, 2,000-character campaign goal, up to 25 tasks per campaign, and automatic workspace AI unit refund on failed provider attempts.
- Add participant progress bar and `localStorage` resume on `/p/<workspace>/<campaign>`, plus AI generation of interactive block types.
- Add safe Telegram-style inline rich text editor (`RichTextarea` / `RichText`) with auto-linked `https://` URLs and per-task Action Buttons (`Add button / link`, configurable style, new-tab, reorder).
- Upgrade Hero Banner upload (`6mb` Server Action limit, 5 MB file limit, uncropped `1600×1200` WebP) with custom Actmodo sliders, direct `Drag on preview` (LMB pan, wheel zoom, RMB reset), and automatic `localStorage` editor draft recovery.
- Add Quick Links / Mini FAQ reordering, custom Actmodo `UtcDateTimePicker` with local-time hint, live lime-outlined deadline `CountdownBanner`, animated vector SVG waiting screen (`not-found.tsx`), and custom Actmodo scrollbars.
- Fix Live Preview font/color overrides from `.app-surface`, Pill-mode `textarea` corners, `.p-task-notes` theme variables, header internal-brief clutter, and Thank-You CTA `https://` hint.

## 2026-12-12 - Account controls and AI handoff

- Add migration 12 for protected account suspension/reactivation, block suspended accounts in the shared Early Access authorization check, and provide admins bounded recent account activity.
- Extend `/app/admin` with account status, reason and recent workspace/platform activity. Protect platform administrator accounts and prevent self-suspension.
- Add a portable `docs/AGENT-HANDOFF.md` and prioritized `docs/roadmap.md`; link them from repository instructions.
- Owner reports migration 11 is applied. Migration 12 is locally validated and awaits owner/operator application to hosted Supabase.

## 2026-12-12 - Campaign Builder validation feedback

- Replace the opaque “Choose a project…” validation error with precise field-specific guidance; keep consent, request handling, quota, provider and backend flow unchanged.
- Add a live campaign-goal character count out of 500 and cover it in the isolated browser flow.
- Normalize known provider 429 metadata into safe UI guidance, separating OpenRouter free-tier limits from upstream capacity, without displaying raw provider text or retrying/failing over.
- Verify with the synthetic loopback Campaign Builder browser flow; no real provider requests or production writes.

## 2026-12-11 - Platform administration and consented analytics

- Add separately granted platform administration, real SQL counts, paginated directories, audited access/plan/feature/moderation controls and migration 8.
- Add confirmed GA4/GTM configuration, runtime opt-in, consent controls and public-only sanitized events. Keep real collection off pending operator Google settings review; no hosted grant or production contact created.
- Verify 67 automated tests and isolated admin/analytics browser flows, including responsive layouts, permission denial, consent and event sanitization.

## 2026-12-11 - MVP participation and response operations

- Add version-bound, consented participant responses with task notes/evidence, idempotent request replay and atomic database rate/volume limits.
- Add exact response counts, status filtering, pagination, protected CSV export with formula neutralization, and publication/response overview progress.
- Prepare approval-gated Gemini/OpenAI structured-output adapters, role/tenant-bound atomic AI attempt reservations, explicit sharing consent and an isolated mocked AI browser flow. No external AI requests or enabling real flags/allowances.
- Verified 63 automated tests, production build, typecheck/formatting and loopback browser flows, including mocked AI, timezone differences, response review/pagination and streamed CSV above 4.5 MB.
- Add read-only database/deployment readiness diagnosis and explicit MVP release/acceptance instructions. Production app remains closed at the time of the read-only check; no hosted migrations or real participant/account changes performed.

## 2026-12-11 - Campaign Studio continuation

- Add organization logo onboarding/settings with safe raster normalization and workspace-scoped Supabase Storage policies.
- Add five reusable scenario starters, shared participant/live preview components and mobile/desktop preview controls.
- Separate saved drafts from published snapshots; preserve response revision/task context and add manual response review statuses.
- Add PostgreSQL coverage for snapshots, logo isolation and review permissions, image/template tests and loopback-only browser smoke harness (`npm run test:studio`).
- Verified TypeScript, production build, formatting, 54 automated tests, Campaign Studio/auth browser fixtures, landing regression and closed-access/preview checks.
- Preserve existing owner/Gemini changes and approved landing. Paid AI stays disabled; no hosted accounts, participant data or Brevo contacts created.
- Prepare Dec 11 social manifesto captions and point to existing per-platform artwork.

## 2026-12-09 - Header logo-switch fix and Campaigns vertical slice

- Fix landing header regression in `app/globals.css` by specifying `.logo.logo-switch { display: inline-grid; }` so `.logo { display: inline-flex }` no longer places both wordmark SVGs side-by-side (restoring desktop nav centering, fixed-position scroll crossfade and mobile header fit).
- Implement Campaigns vertical slice (`202612090002_campaigns.sql`, workspace `/app/w/:workspaceId/campaigns` and `/campaigns/:campaignId` editor, public `/p/:workspaceSlug/:campaignSlug` participant checklist & feedback route, deterministic `buildStructuredDraft`, and atomic `reserve_ai_budget` SQL ledger).
- Keep paid AI providers disabled (`ai_request_limit = 0`, `getCampaignProvider()` rejects) and keep `/p/` closed when `APP_ACCESS_MODE` is closed or campaign is not `published`.

## 2026-12-09 - Google, Discord and email sign-in

- Implement social provider buttons alongside email links, preserving invite-only/configured gates and approved landing/header/waitlist.
- Add provider/authorize-URL validation and shared PKCE/getUser/Early Access completion; sign denied sessions out locally and map cancellation/expired/errors to safe retry pages.
- Add pending/sending feedback, local vector icons and mobile login overflow correction.
- TypeScript/build and 51 automated tests passed. Browser checks passed for server-action redirects/PKCE cookies, email create_user:false, provider tampering, cancellation, mobile/desktop and no browser errors. Loopback fixtures only, no real accounts/emails/contacts.
- Local Supabase app variables are still unset; hosted consent/linking/delivery/access remain unverified. No remote schema/provider changes.

## 2026-12-09 - Phase 2 Foundation and launch creative kit

- Begin explicitly authorized private /app foundation without editing landing components/styles, waitlist, logo or production domain.
- Implement Supabase SSR/PKCE structure, closed/invite-only gate, onboarding, workspaces/projects, saved context, team invitations, settings, role-aware data/actions and honest dashboard states.
- Add transactional SQL migration, RLS, operator-only access grants, locked plans/flags/usage/audit foundations and quota enforcement. Test actual PostgreSQL isolation/roles/mutations through embedded PGlite.
- Prepare provider-independent AI contract with calls disabled. No provider keys, billing service or paid request enabled.
- Append only missing blank application env fields; document exact Supabase owner steps and unresolved live email/persistence checks.
- Record official X/Telegram and Instagram setup state. Build three branded posts in four formats and six reusable rubric templates in four formats: 36 PNGs + editable SVGs, content manifest, renderer, licensed fonts and local gallery. No account publication.
- Release checks passed: TypeScript (regenerated route types, non-incremental check), 40 automated tests including real embedded PostgreSQL RLS/role/quota/invitation checks, production build, formatting, application preview browser checks at 320/390/768/1440 and landing regression smoke.
- Simulated Vercel checks passed: preview is blocked with HTTP 404 even with its flag enabled, closed private routes redirect, no public login/signup, no-store responses and no callback open redirect. Preview denial is enforced before streaming, not only by page notFound.
- Verified 12 campaign PNGs and 24 template preview PNGs against exact dimensions and corresponding editable SVGs; corrected portrait artwork/text layering during visual review. Generated outputs stay local; art/fonts/renderer are reproducible source.
- Hosted Supabase auth/email/persistence remain unverified pending owner setup. No paid providers, social publication, domain changes or production Brevo contacts.

## 2026-12-09 - ACT marketing concept and X banners

- Record owner-approved ACT — Activate. Create. Transform. and primary slogan Don't wait. Just ACT. in shared strategy/memory.
- Owner reports official X profile exists; no handle provided and no social links guessed.
- Generate three distinct light/lime X banner candidates with the built-in image_gen tool and supplied logo reference. Save originals, exact prompts and final 1500 x 500 PNG exports in marketing/x-profile.
- Verify final dimensions, legible copy and composition. No website change, social upload or production contact creation.

## 2026-12-09 - Interaction polish

- Smooth logo crossfade, header/navigation/CTA hover and focus colors, mobile dropdown transitions and responsive menu reset.
- Escape closes mobile menu and restores toggle focus. Loading form exposes busy/status feedback, disables controls and recovers from timeout/errors without losing values.
- Document future real route loading/error behavior in docs/interactions.md; no new routes or /app created.
- TypeScript/build and browser checks passed for normal/reduced motion, scroll logo states, Escape/focus/resize and mocked loading/error recovery. No contacts created.

## 2026-12-09 - Domain readiness and provisional branding

- Owner reports successful Vercel deployment, Hostinger xyz DNS and Brevo list/attributes/Production variables configured. IONOS .com review and Brevo sender authentication remain pending.
- Create .env.local only when absent and confirm Git exclusion; never overwrite/read out secrets.
- Centralize SITE_URL with current live www.xyz default, public URL builder and explicit allowed origins. Document .com migration, auth callbacks, contact independence and rollback; no premature redirects.
- Add read-only Brevo readiness command; no production test contacts created.
- Apply reviewed supplied wordmark and derive vector, multi-resolution ICO and Apple icons. Keep raw mockups/account screenshots local. Share image becomes domain-neutral.
- Validation: TypeScript, production build, formatting, 34 unit/contract tests and desktop/mobile browser smoke passed. ICO verified at 16/32/48/64/128/256 and Apple icon at 180px.
- Production read-only pages and invalid email/missing-consent submissions returned expected 200/400 responses; neither submission reaches Brevo contact creation. No test contacts created.
- Local readiness command correctly reported missing credentials; .env.local contains owner-fillable blanks. Actual Brevo persistence remains unverified.

## 2026-12-09 - Production preparation

- Preserve landing visuals; contact changed to hello@actmodo.xyz.
- Add canonical/OG/Twitter SEO, share image, robots, sitemap and preview noindex.
- Replace filesystem waitlist with Brevo server-side integration and explicit errors.
- Add provider contract tests, browser success/error checks, runtime pin and deployment guide.
- Establish shared agent memory.
- Validation passed: TypeScript, production build, formatting, 21 mocked Brevo tests and production browser smoke (desktop/mobile 320/390/768, form success/error, FAQ, tabs, SEO endpoints, social image, no page errors).
- No live Brevo call was made: owner credentials are not configured. Production setup remains pending owner.
- Source pushed to GitHub main and remote SHA verified: e9d2e83c38aeed4c4911a3b7fa0f144e94d1431a. Staged-file audit excluded secrets, local environments, participant exports and build/dependency artifacts.

## 2026-12-09 - Lime logo preference

- Owner requested the lime logo instead of the dark version. Use supplied actmodo-color (1).svg paths without its presentation background; preserve wordmark geometry and all other page styles.
- Updated shared wordmark and social image. Existing lime-backed icons unchanged.

## 2026-12-09 - Scroll-responsive header

- Owner supersedes the all-lime logo choice: restore dark wordmark everywhere, including the share image.
- At the existing scroll threshold the compact header becomes dark with lime wordmark, light navigation, adapted lime CTA, mobile menu and focus colors. Returning to top restores the initial light header/dark logo. Other landing styling is unchanged.
- TypeScript and production build passed. Browser checks passed for desktop/mobile shrink, theme/logo switching and restoration, mobile menu colors and dark footer logo.

## 2026-12-11 - Active com domain and waitlist directory

- Default canonical/public origin follows active www.actmodo.com; preserve independent xyz mailbox and legacy origins. Update operator migration guidance.
- Add separately guarded read-only Brevo waitlist directory and paginated, minimized contact display; no writes or auto beta approval.
- Add concrete Senzo Crypto Lab beta test guide and next MVP milestones. TypeScript and 69 automated tests passed.

## OpenRouter preparation

- Add free-only OpenRouter campaign adapter with fixed host, zero-price/privacy/JSON routing and complete-output validation, preserving Gemini/OpenAI.
- Extend readiness/env/setup docs and synthetic unit/browser transport. No real key, external inference, workspace enablement or paid fallback.

- Validation: 73 automated tests, TypeScript, production build, formatting and synthetic browser campaign/admin/analytics flow passed. Browser AI generation used the OpenRouter adapter via loopback only; no external inference.

## Audience and campaign insights

- Add consent-scoped workspace audience directory/detail, normalized self-reported contact grouping, search/segments/tag filters, team notes/tags and history pagination.
- Add SQL response/review metrics, UTC daily activity, campaign results and task completion by saved revision, with responsive tables/chart and accessible count table.
- Add migration 9 and tenant/role/consent/revision/aggregate tests, synthetic browser acceptance and deployment instructions. No paid API, live model call or hosted migration.

- Validation: 75 automated tests, production build (including TypeScript), formatting and full synthetic studio/admin/analytics/audience browser flow passed. Audience/insights layouts checked after content loaded at 320/390/768/1440; desktop insights and mobile audience screenshots inspected. No real participants or external provider writes.

## Campaign Operations and Product Vision materials

- Add UTC publication windows, pause/cap controls, saved-draft readiness, safe separate draft copy and migration 10 with server/SQL enforcement.
- Add real SQL and isolated browser checks for intake states, roles, copy/retry behavior and responsive controls.
- Prepare third social post, five platform compositions with PNG/JPG/SVG exports, dimension references and updated Ukrainian product overview/roadmap. No social publishing or external inference.

- Validation: 78 automated tests, TypeScript/production build, formatting and synthetic browser studio/audience/admin/analytics/operations checks passed. Operations cover future visibility, paused/ended/full public states, viewer denial, UTC controls, copy redirect and 320/390/768/1440. Five marketing compositions were rendered to PNG/JPG plus editable SVG, dimension/text bounds checked and representative X/feed/Story images visually inspected. No real AI calls, participant writes, hosted migrations or social publishing.

## 2026-12-12 - OpenRouter local setup and application guides

- Explain the Campaigns workspace URL and AI availability gates; show the precise local disabled reason and fix the OpenRouter provider label.
- Add detailed English and Ukrainian guides to the current sidebar pages, actual functionality, limitations, planned modules and setup paths.
- Add root Gemini handoff context and update shared agent/AI/README docs for active .com and owner-configured local OpenRouter. No secrets, hosted database writes or external AI requests.
- Validation: 13 synthetic provider tests, TypeScript, production build and formatting passed.

## 2026-12-12 - Campaign Builder UI

- Reworked the generation form as a responsive premium Campaign Builder panel using the installed Sparkles icon, restrained lime-to-mint border, accessible focus and reduced-motion rules. Removed provider-brand copy from the application UI.
- Renamed campaign fields and action, clarified external-context consent, retained consent gating and single-attempt/backend flow. Updated the synthetic browser test to verify disabled-before-consent and one successful mock generation.
- Validation: 13 provider tests, 2 campaign-studio tests, synthetic full-studio browser flow, typecheck, production build and Prettier passed; no external inference.

## 2026-12-12 - Platform admin control plane

- Add migration 11 for data-driven project/member/AI/campaign plan allowances, per-workspace overrides, workspace active/suspended status and audited non-owner membership role management.
- Expand admin directories with account↔workspace membership data, owner/member activity timestamps, aggregate AI usage and a bounded, non-sensitive workspace event feed; add an editable plan catalog.
- Update platform admin documentation and agent handoff. Hosted migration is not applied.
- Validation: PGlite migration/authorization test, TypeScript, production build and synthetic studio/admin responsive UI checks passed. No hosted writes or real account data used.

## 2026-12-12 - Public campaign use case

Added /web3-campaign-management with product workflow, sample editor screenshot, page-specific metadata, sitemap entry and homepage footer link.

Public Solutions navigation now connects campaign management, testnet feedback, community onboarding, campaign analytics, and separate Galxe Quest and Zealy comparisons. All six routes are in the sitemap. Verify production after deployment.

Solutions design update: homepage and six public guides share an icon-based disclosure menu. The guide catalog uses scroll-snap cards with touch and arrow controls. Guide artwork uses approved product screenshots with sample data. Production build passed locally.

Winter public-site polish: responsive Solutions menu uses lime icon containers and contrasting hover states. Product screenshots are displayed larger. A decorative, pointer-transparent snowfall overlay is enabled on public pages and disabled for reduced motion.

Solution artwork now uses native 4x browser captures of the synthetic workspace, displayed losslessly. Snow uses branched crystals and lateral drift on public pages.

Winter wordmarks: public landing header/footer and Solutions headers use approved Santa SVGs from src/winter-logos with proportional seasonal sizing. Switch WINTER_BRANDING in lib/brand.ts off at season end.

Responsive `/app` workspace chooser: stack action buttons (`Platform administration`, `Create workspace`, `Your invitations`) in a column at `<= 850px` so mobile and tablet layouts do not overflow.

## 2026-12-12 - AI diagnostics and deeper Insights analytics

- Classify non-429 AI provider rejections (`401/403` credentials, `402` credit/billing limit, `400/404` model/parameter rejection, `timeout`) into safe user-facing messages without exposing raw provider error text or retrying.
- Add migration 13 (`202612120003_insights_analytics.sql`) and `workspace_campaign_insights_filtered` RPC for UTC date-window/custom-range filtering, campaign filtering, period-over-period response comparison, and per-task review-status breakdowns.
- Upgrade `/app/w/[workspaceId]/insights` with UTC filters, comparison chart/metrics, expanded tables, graceful fallback when migration 13 is not yet hosted, and role-checked filtered CSV export (`/app/w/[workspaceId]/insights/export`).
- Verified 85 automated tests (including PGlite coverage for migration 13), TypeScript check and production build.

## 2026-12-12 - Honest task feedback outcomes (migration 14)

- Add migration 14 (`202612120004_task_outcomes.sql`) with `task_outcomes` JSONB column on `campaign_submissions`, 11-arg `submit_campaign_entry` overload (preserving 10-arg backwards compatibility), and `stuck`/`skipped` counts in `workspace_campaign_insights_filtered`.
- Replace rigid public campaign checkboxes with per-task outcome buttons (`Done`, `Got stuck` with inline blocker note, and `Skip` on optional tasks); required tasks accept either `Done` or `Got stuck` with a brief note without inflating `completed_task_ids`.
- Show `stuck` badges/labels in Participant feedback and `Got stuck` / `Skipped` columns in Insights tables and CSV export; refine AI Campaign Builder prompt to set `required` selectively.
- Verified locally by owner end-to-end plus 85 Playwright/PGlite tests, TypeScript and production build.

## 2026-12-12 - Campaign Page Customizer & 5 Web3 themes (migration 15)

- Add migration 15 (`202612120005_campaign_themes.sql`) adding `theme_config` on `campaigns`, `default_theme_config` on `workspaces`, freezing `theme_config` in `get_campaign_draft_snapshot`, and adding `set_campaign_theme` and `set_workspace_brand_kit` RPCs.
- Add `lib/application/campaign-theme.ts` with 5 curated Web3 presets (`Clean Light`, `Dark Protocol`, `Soft Glass`, `Bold Acid`, `Warm Editorial`), strict Zod/HTTPS validation, Contrast Guard, and CSS variable generator.
- Add `CampaignThemeCustomizer` in the campaign editor with instant Desktop/Mobile and Campaign/Thank-You Live Preview, Hero banner, Quick Links, Info Callout, Mini FAQ, Custom Thank-You Screen, and Workspace Brand Kit controls.
- Render frozen campaign themes on public `/p/<workspaceSlug>/<campaignSlug>` pages (with automatic dark/light Actmodo wordmark switching and OpenGraph banner image support).
- Verified 89 automated tests (including `tests/campaign-theme.spec.ts` and PGlite migration 15), TypeScript and production build locally.

## 2026-12-13 - P2.5 polish and P2.6 Interactive Campaign Engine (migration 16)

- P2.5 polish: remove public fallback to internal `goal` in `CampaignIntro` and public metadata, raise dark-theme muted text contrast (`#b8c4d6`), and clarify Hero banner aspect ratio (`16:5 · 1600×500`).
- Add migration 16 (`202612130001_interactive_blocks.sql`) adding `config` JSONB on `campaign_tasks`, extending `kind` with `quiz`, `poll`, and `rating`, freezing `config` in `published_snapshot`, and automatically inheriting `workspaces.default_theme_config` (Brand Kit) on newly created campaigns.
- Build interactive Quiz (multiple-choice with auto-check), Poll (vote), and Rating (1–5 / 1–10 scale with labels) block editors in Campaign Studio and interactive participant runner with live Progress Bar and localStorage progress resume.
- Extend Gemini/AI structured output schema and instructions to generate interactive `quiz`, `poll`, and `rating` blocks directly from a campaign prompt.
- Verified 91 Playwright/PGlite tests (including migration 16), TypeScript and production build locally.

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

# Actmodo product and engineering roadmap

Updated 12 December 2026. This is the working product plan, not a public delivery promise. “Implemented” means present in the repository; it does not imply hosted configuration or release acceptance unless explicitly stated.

## Product direction

Actmodo is a private, AI-assisted workspace for Web3 teams to plan campaigns, coordinate community participation, test products and learn from feedback. The MVP focuses on a reliable campaign lifecycle: organize project context, create and edit a campaign, publish it, collect consented participant responses and review results.

## Current product map

| Area                                                | State                                                       | Notes                                                                                                                                                                         |
| --------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login and access                                    | Implemented                                                 | Supabase email, Google and Discord; invite-only Early Access.                                                                                                                 |
| Workspaces and projects                             | Implemented                                                 | Members, roles, projects, saved knowledge sources, workspace logo and settings.                                                                                               |
| Campaign Studio                                     | Implemented                                                 | Scenario starters, manual/AI draft paths, editor, preview, explicit publish and public campaign participation.                                                                |
| Responses and audience                              | Implemented                                                 | Review statuses, audience grouping/annotations, paginated results and CSV export. User supplied contact fields are self-reported, not verified identity or marketing consent. |
| Campaign operations                                 | Implemented                                                 | Start/end windows, pause/cap, readiness checks and safe campaign duplication.                                                                                                 |
| Insights                                            | Implemented; migration 13 verified via `mvp_readiness()`    | UTC date windows, custom ranges, campaign filter, period-over-period comparison, per-task review breakdown and filtered CSV export (`schema_version: 13`, `audience_insights: true`, `insights_analytics: true`). |
| Platform admin                                      | Implemented; migrations 11–13 verified via `mvp_readiness()` | Plan catalog, workspace quota overrides/status, membership roles, account suspension/activity and directories.                                                                                                    |
| Account suspension and activity history             | Applied to hosted Supabase                                  | Migration 12 verified (`schema_version: 12`, `account_controls: true`).                                                                                                                       |
| AI provider                                         | Implemented; live draft generation verified by owner         | OpenRouter free-only adapter with safe non-leaky diagnostic error classification (`auth`, `payment`, `model_or_params`, `timeout`, `upstream`). Owner verified a real AI Campaign Builder draft generation end-to-end. |
| Campaign Page Customizer & 5 Themes                 | Approved next slice (P2.5)                                  | Structured JSON theme system (5 Web3 presets, custom colors/fonts/radius + Contrast Guard, Hero banner, Quick Links, Info Callout, Mini FAQ, Custom Thank-You Screen, Workspace Brand Kit). |
| Billing/subscriptions                               | Not implemented                                             | Current allowances are administrative totals, with no billing or automatic quota reset.                                                                                       |
| Knowledge Engine, Community Activation, Testnet Lab | Planned                                                     | Future modules; don't imply these are live product features.                                                                                                                  |

## Ordered next work

### P0 — Finish account operations (local implementation ready; hosted migration pending)

- Account active/suspended controls, protected operator rules and recent account activity summaries are implemented locally.
- Apply migration 12 and verify the behavior on hosted Supabase before deploying the matching application code.
- Prevent an administrator from suspending their own account or another platform administrator through the UI/RPC.
- Apply the new migration only after review; verify suspension immediately blocks protected reads/writes and reactivation restores access.
- Follow with a searchable, paginated account/workspace event timeline if beta operations need more than recent summaries.

### P1 — Verify the real Campaign Builder path

- Diagnose why the provider dashboard showed no OpenRouter requests before authorizing another live request.
- Confirm production/local environment, workspace feature, positive plan allowance, request reservation, actual provider response and saved editable campaign draft as separate checkpoints.
- Keep free-only routing, no automatic retry, transparent failed-attempt accounting and context-sharing consent. Never test with participant responses or secrets.
- Improve draft save/reopen/refine flows only after the live provider path is understood; manual/template campaign creation remains available.

### P2 — Deepen campaign analytics (Implemented; migration 13 verified live)

- UTC date range presets (`7/14/30/90d`) + custom UTC ranges (up to 365d), campaign filter, period-over-period comparison, per-task review-status breakdown, and role-checked filtered CSV export (`/app/w/[workspaceId]/insights/export`) are implemented and verified (`schema_version: 13`, `insights_analytics: true`).

### P2.5 — Campaign Page Customizer & 5 Web3 Themes (Owner-approved next slice)

- Structured JSON theme configuration stored per campaign (and frozen in `published_snapshot` on Publish) with real-time updates in Live Preview (Desktop + Mobile) and public `/p/<workspaceSlug>/<campaignSlug>`. No arbitrary user HTML/CSS.
- 5 preset Web3 themes: **Clean Light**, **Dark Protocol**, **Soft Glass**, **Bold Acid / Brutalist**, **Warm Editorial** — each customizable (accent/background/card/text colors, curated font pair, corner radius) with automatic **Contrast Guard**.
- **Hero banner (16:9)** image or gradient header (also usable for social sharing previews).
- Optional toggleable modular blocks: **Quick Links** (1–3 safe action links), **Info / Context Callout**, and **Mini FAQ** (2–4 Q&As).
- **Custom Thank-You Screen**: custom message + 1–2 next-step CTA buttons (e.g. join Telegram/Discord or return to app).
- **Workspace Brand Kit**: default workspace styling inherited automatically by new and AI-generated campaigns.
- **Honest Task Feedback Outcomes**: support `Completed / Got stuck / Skipped` per-task outcomes (with friction notes when blocked) alongside strict checklist mode, and tune AI prompt so `required` is applied selectively.

### P3 — Define plans before billing code

- Decide audience, allowances, reset cadence, model cost policy, overage behavior, trial duration and upgrade/downgrade rules.
- Present current access as Early Access allowances until a real paid plan/payment provider is selected.
- Then implement plan/status/history UX and payment webhooks with server-side entitlement checks. Never treat client UI state as the billing authority.

### P4 — Expand product modules

1. Knowledge Engine: source library, provenance, freshness, permissions and controlled context retrieval.
2. Community Activation: reusable participation journeys and integrations, with human review and consent boundaries.
3. Testnet Lab: guided test tasks, safe test-environment instructions and feedback analysis.
4. Growth Intelligence: cross-campaign learning only after analytics definitions, privacy and data quality are established.

## Release discipline

- Keep public landing/brand design frozen unless the owner explicitly asks for changes.
- Preserve invite-only access, tenant RLS, audit logs, participant consent, idempotent submission and published campaign snapshots.
- Every schema change gets a new ordered migration and synthetic PostgreSQL authorization coverage.
- Apply hosted migrations only after the owner/operator reviews and runs them. A local/browser fixture is not proof of hosted behavior.
- See `docs/agents/STATUS.md` for dated execution state, `docs/agents/DECISIONS.md` for settled decisions and the feature docs for implementation details.

## Public search visibility

- Establish a baseline in Google Search Console for actmodo.com. Verify the domain, submit the canonical sitemap, and use URL Inspection to confirm indexing and Google-selected canonical. Check permanent redirects from the legacy .xyz domain while preserving its mail records.
- Start with public English use-case pages for Web3 campaign management, testnet feedback collection, and Web3 campaign analytics. Use real screenshots, explain each workflow, and label Early Access and roadmap features accurately. Give each page its own metadata, canonical URL and internal links, and include it in the sitemap.
- Research competitor-alternative queries before writing comparisons. Publish only where Actmodo addresses the same use case. Cite official sources and distinguish available features from planned ones.
- Keep public pages crawlable for Googlebot and OAI-SearchBot. Track non-brand impressions and clicks in Search Console, relevant referrals in GA4 when enabled, and waitlist signups. Periodically check whether search-enabled assistants cite Actmodo for a fixed set of relevant prompts.

Public Solutions navigation now connects campaign management, testnet feedback, community onboarding, campaign analytics, and separate Galxe Quest and Zealy comparisons. All six routes are in the sitemap. Verify production after deployment.

## Execution update ? 13 December 2026

P2.5 polish and P2.6 Quiz/Poll/Rating, AI generation and participant resume are implemented in c08e24d. Release acceptance remains pending against hosted schema and production. Next engineering scope is Refine with AI, followed by P2.6b evidence/bug reports and block insights. Drag-and-drop remains unconfirmed. See the latest handoff for code, working-tree and hosted-status distinctions.

### P2.7a — Account Profile & Identity Foundation (Implemented, pushed in `7a14cb2`; migrations 17–19 pending hosted apply)

- Single Supabase Auth account extended with workspace-independent `/app/profile` (`username`, `bio`, `language`, `timezone`, lightweight `256×256` WebP avatar), real My Workspaces with roles, real Connected Accounts, Preferences, Security & Privacy (`/privacy`, `/terms`, personal JSON export, controlled account closure requests), and sidebar/topbar account dropdown menu.

### P2.7b — Participant Profile, My Campaigns & Cross-Device Progress (Implemented, pushed in `4855ebd`; migration 21 pending hosted apply)

- Curated Web3 interests (up to 8 tags), optional signed-in submission attribution (`participant_user_id`), RLS-protected `participant_campaign_progress` cross-device sync, and **My campaigns & participation** dashboard on `/app/profile` while preserving 100% open anonymous `/p/...` participation.

### P2.7c — Referral Program & AI Unit Rewards (Implemented locally; migration 22 pending hosted apply)

- Server-enforced `/r/[code]` links, HttpOnly `actmodo_ref` cookie + `/auth/callback` attribution, strict anti-abuse (no self-referrals, no signup-only rewards, no retroactive claims after publishing), one-time AI unit bonuses granted to a single owned workspace (`+5` referrer, `+3` welcome, `+10` at 3 activations, `+20` at 5 activations), **Invite & earn** dashboard on `/app/profile`, and read-only admin referral metrics.
- Next engineering milestone: **P3 — Billing, Subscriptions & Admin Promo Codes**.

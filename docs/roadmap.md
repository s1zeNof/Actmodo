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
| Insights                                            | Implemented baseline                                        | SQL-backed campaign/task aggregates and response trends. Deeper filters/reporting remain planned.                                                                             |
| Platform admin                                      | Implemented locally; migration 11 reported applied by owner | Plan catalog, workspace quota overrides/status, membership roles and account/workspace directory. Hosted behavior has not been independently queried here.                    |
| Account suspension and activity history             | In progress                                                 | Migration 12 and UI are being prepared; not yet applied to hosted Supabase.                                                                                                   |
| AI provider                                         | Adapter implemented; live acceptance unverified             | OpenRouter free-only adapter is configured locally per owner, but owner reports no provider transactions from earlier attempts. Do not claim live generation is verified.     |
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

### P2 — Deepen campaign analytics

- Add date range and campaign filters, export filters and clear UTC date semantics.
- Expand per-task completion and review-status breakdowns and response trend comparison.
- Keep all counts sourced from tenant-authorized database aggregates. GA4 remains a separate consent-gated traffic source; do not invent user-to-campaign attribution.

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

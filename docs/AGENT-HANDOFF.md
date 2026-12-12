# Actmodo — handoff for any AI coding agent

**Start here when changing agents.** Repository: `https://github.com/s1zeNof/Actmodo`, branch `main`. Local project: `D:\My IT Projects\Actmodo`.

## Read first

1. `AGENTS.md` — mandatory repository rules and current owner decisions.
2. `docs/agents/README.md` — shared memory maintenance process.
3. `docs/agents/STATUS.md` — current implementation, validation and unresolved work. Prefer its newest dated entry over older notes.
4. `docs/agents/DECISIONS.md` — settled product/security decisions.
5. `docs/agents/ARCHITECTURE.md` — routes, code boundaries, data/security model.
6. `docs/roadmap.md` — ordered product work and implemented/planned distinction.
7. `GEMINI.md` only when using Gemini CLI; keep it aligned with STATUS and this file.

Then read only the feature docs that match the task:

- App routes and current capabilities: `docs/application-guide.en.md` or `docs/application-guide.uk.md`
- Database/auth/RLS: `docs/application-foundation.md`, `docs/supabase-setup.md`
- Admin: `docs/platform-admin.md`
- Campaign authoring/publishing: `docs/campaign-studio.md`, `docs/campaign-operations.md`
- AI provider and consent: `docs/ai-drafting.md`
- Audience/results: `docs/audience-insights.md`
- Analytics: `docs/analytics.md`
- Release process: `docs/mvp-release.md`

Suggested first instruction when starting with another agent:

> Continue Actmodo from the repository state. Read `AGENTS.md`, `docs/AGENT-HANDOFF.md`, then the linked current status/decision/architecture/roadmap and the feature documents relevant to the task. Inspect `git status` before editing. Do not overwrite unrelated owner changes. Tell me what is implemented, what is only planned, what is still pending in hosted services, and validate changes with synthetic/local checks. Do not read or request secrets, participant exports, or perform hosted writes without my explicit instruction.

## Product, brand, and owner constraints

- Actmodo is an AI-assisted operating workspace for Web3 teams. Brand: **ACT — Activate. Create. Transform.** Slogan: **Don't wait. Just ACT.**
- The public landing page and its logo, colors, typography, animations and header behavior are approved. Don't alter them for app work.
- Canonical domain is `https://www.actmodo.com`. Business contact mailbox remains `hello@actmodo.xyz`.
- Stack: Next.js App Router/React/TypeScript, Supabase Auth/Postgres/Storage, Vercel, Brevo waitlist. Private Early Access/invite-only; no public signup.
- Do not build billing or claim future modules are live. Current AI allowances are admin-configured totals, not recurring subscriptions.
- OpenRouter provider adapter is implemented; owner reported no usage/transactions for earlier requests. Real provider acceptance remains unverified; do not claim otherwise or trigger paid/live calls without explicit owner intent.

## Current implementation and next item

- Working product includes app auth, workspaces/projects/knowledge sources, campaign builder/editor/preview/publish, public participation, response review/export, audience/insights, campaign operations and platform admin.
- Platform admin migration 11 (`202612120001_admin_control_plane.sql`) was reported ready/applied by the owner after they corrected migration ordering. We have not independently queried hosted Supabase.
- Current requested work starts with account-level suspension, account/workspace history in admin, then provider verification, analytics improvements, subscription design and future product modules. See `docs/roadmap.md` for stages and acceptance boundaries.
- Check `git status` before editing. There may be owner/Gemini changes in the shared working tree; don't discard or overwrite unrelated modifications.

## Safety and verification rules

- Never read, print or commit `.env.local`, API keys, passwords, participant records, waitlist exports, or private `src/mockups` screenshots. Use `.env.example` only for variable names.
- Don't create production users/contacts or send live provider requests as a test. Treat local `.env.local` as potentially connected to hosted Supabase.
- Every DB change is a new numbered SQL migration. Do not paste Markdown into the Supabase SQL editor. Apply hosted migrations only after owner/operator review; report which exact migration(s) need manual application.
- Maintain narrow security-definer RPCs with authorization checks, fixed search paths, RLS, bounded inputs and audit records. Never add a service-role client or broad tenant bypass.
- Keep consent meaningful: project context/saved-source excerpts may be sent to an external AI provider only after explicit consent; participant responses are excluded.
- Use synthetic loopback fixtures/PGlite for tests. State clearly that those do not prove hosted provider, auth, email or database behavior.
- After meaningful changes update `docs/agents/STATUS.md`, `docs/agents/CHANGELOG.md`, feature docs and `GEMINI.md` if the handoff changed. Don't commit/push unless asked.

## Quick references

- Product roadmap: `docs/roadmap.md`
- Ukrainian overview: `docs/product-overview.uk.md`
- Supabase migration sequence: `supabase/migrations/` (apply in filename order; verify current hosted schema first)
- App local start: `npm run dev` → `http://127.0.0.1:3000/app`
- Main local checks: `npm run typecheck`, `npm run build`, `npm run test:studio`; PostgreSQL migration tests are in `tests/` and run via Playwright.

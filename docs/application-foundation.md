# Phase 2 — Application Foundation

## Scope and status

Phase 2 is now authorized. The landing, logo assets, header behavior, waitlist and production domain remain unchanged. This release builds the foundation, not the entire campaign MVP. No paid provider, billing service or AI API is connected.

Implemented: private-access gate, server-validated Supabase authentication, multi-step onboarding, transactional workspace/first project creation, workspace switching, project creation, shared notes/documentation URL storage, member roster, invitations/acceptance, workspace rename, plan limits, audit activity, scoped search and user menu. These operations require the owner's Supabase configuration and approved accounts. Without it, routes fail closed; local preview shows only empty layout state, not a fake backend.

Campaign generation/editor/publication/participation/feedback are the next vertical slice. Planned modules have no working navigation links or API endpoints. AI provider interface is independent of Gemini/OpenAI/OpenRouter, but the current provider factory always rejects calls. There are no provider secrets, model requests or costs.

## Design direction

Use the landing's cloud/white surfaces, ink text, lime action color, Space Grotesk/Inter and subtle borders. A quiet fixed sidebar gives project context; the overview emphasizes the next actual onboarding step instead of manufactured growth metrics. ACT is a brand framework, not forced into cryptic navigation: projects/team activate, knowledge supports creation, future feedback/intelligence supports transformation. All application CSS is scoped under .app-surface or a- classes in app/app/application.css. Existing landing CSS/components are not modified.

## Routes

| Route                                   | Behavior                                                         |
| --------------------------------------- | ---------------------------------------------------------------- |
| /                                       | Existing public marketing site                                   |
| /app                                    | Closed-access page by default; approved users choose a workspace |
| /app/login                              | Google/Discord and invited email links; no public sign-up        |
| /auth/callback                          | PKCE code exchange; validates user and database access grant     |
| /app/access                             | Access-not-approved explanation                                  |
| /app/onboarding                         | Authenticated three-step workspace/project creation              |
| /app/invitations                        | Pending invitations for the confirmed user's exact email         |
| /app/w/:workspaceId                     | Real overview after server membership checks                     |
| /app/w/:workspaceId/projects            | Project list/create within quota                                 |
| /app/w/:workspaceId/projects/:projectId | Project context, tenant-scoped                                   |
| /app/w/:workspaceId/knowledge           | Shared workspace context                                         |
| /app/w/:workspaceId/team                | Member roles, invitation creation/history                        |
| /app/w/:workspaceId/settings            | Workspace name and plan/usage limits                             |
| /app/preview                            | Local-only, explicitly enabled read-only empty-state layout      |

Future public campaign routes will be separate from /app (for example /p/:project/:campaign); none are created in this release. /app routes have noindex/nofollow, no-store responses and are excluded from the sitemap. Robots is not an access control mechanism.

## Authentication and authorization

APP_ACCESS_MODE must explicitly equal invite-only; every other value (including blank/public) leaves access closed. Supabase sign-up must also be disabled remotely. signInWithOtp uses shouldCreateUser:false. Accounts are provisioned by the owner in Supabase; there is no public account creation endpoint. Built-in Supabase email quotas apply; do not assume production email delivery has been tested.

Login now supports Google/Discord in addition to email. Initiation allowlists providers, requests identity/email scopes only and redirects to the configured Supabase authorize endpoint. All methods share code exchange -> getUser -> explicit boolean has_early_access approval. Denied/unverifiable sessions are signed out locally. Callback error descriptions and arbitrary next URLs are not rendered/used. OAuth cancellation is retryable. Provider secrets remain in Supabase; actual consent/linking requires an approved-account test.

requireUser validates auth.getUser against Supabase, then the authenticated has_early_access RPC. The RPC matches the confirmed auth.users email against private.early_access. A session alone is not sufficient. Every protected page/data function and mutation action rechecks access. The route-scoped Next.js proxy only refreshes sessions; it is not the authorization boundary. Revoking an access grant blocks subsequent RLS reads/writes even with an existing JWT.

SSR uses only the publishable/legacy anon key and the current user's session. sb_secret and legacy service_role credentials are rejected. No service-role client exists. Secrets never enter client components. PKCE callback always redirects to a configured trusted origin, not incoming Host or a user-provided next parameter.

APP_AUTH_ORIGIN defaults to SITE_URL. Override only to a trusted configured deployment origin; local HTTP localhost/127.0.0.1 is permitted outside Vercel. Explicit callbacks must also be allowed in Supabase. A .com migration must update SITE_URL, Supabase auth URL allowlists and any intentional APP_AUTH_ORIGIN override; cookies do not transfer between domains.

## Database boundaries

Migration: supabase/migrations/202612090001_foundation.sql. No users/participant data are seeded.

- private.early_access: operator-controlled email access grants, not exposed through the public API.
- profiles: self-readable display name; created/updated during onboarding.
- plans: locked entitlement definitions; early_access includes 3 projects, 5 seats, zero AI requests.
- workspaces: tenant identity, creator and locked plan assignment. Max 3 workspaces per creator.
- workspace_memberships: owner/admin/member/viewer. Owner is created only by transactional onboarding.
- projects: tenant-scoped identity/description.
- knowledge_sources: project notes and URL references; composite foreign key prevents project/workspace mismatch. Max 50 sources and 30,000 characters each. URLs are never fetched: there is no SSRF-prone ingestion or embeddings pipeline yet.
- workspace_invitations: exact confirmed-email acceptance, roles excluding owner, expiry/status history. Pending invitations reserve seats. No email is sent by workspace invitation creation. The teammate must separately be approved/provisioned for Early Access.
- workspace_features: disabled release flags; regular users/admins cannot mutate them. A flag does not publish an unfinished route.
- usage_events: append-only preparation for provider usage. No client writes; no AI usage is recorded because AI is disabled.
- audit_events: immutable from the client, transactional activity records without raw context/secrets.

RLS covers all public tables. Direct client writes to role/plan/usage/audit tables are not granted. Narrow security-definer RPCs perform writes with fixed empty search_path and explicit authorization. Tenant data comes through the user's session. Workspace/project/member limits are checked under transaction/advisory locks; onboarding creates profile/workspace/owner/project together or rolls back. Paid subscription lifecycle, payments and provider credentials are intentionally not implemented.

## Local preview and tests

`npm run dev:app` starts the local Next.js server with only APP_PREVIEW_ENABLED=true. Open http://127.0.0.1:3000/app/preview. This does not enable login, bypass auth/RLS, write data or seed examples. Preview is blocked whenever VERCEL or VERCEL_ENV is present, even if its flag is true. /app without Supabase stays closed.

TypeScript/build and PostgreSQL tests run without external accounts. tests/foundation-db.spec.ts executes the real migration in embedded PostgreSQL (PGlite), seeds synthetic test-only users and checks cross-tenant denial, viewer restrictions, role/plan protection, limits, composite foreign key, invitation acceptance, revoked access and anonymous denial. This verifies SQL behavior, not hosted Supabase email/PKCE delivery.

Browser preview smoke: start a local production server with APP_PREVIEW_ENABLED=true on port 3103, then `npm run test:app`. APP_SMOKE_URL can override the target. It checks 320/390/768/1440 layouts, sidebar/search keyboard behavior, closed protected routes and noindex. For the closed-deployment regression start a separate local server on 3104 with VERCEL=1, VERCEL_ENV=production and APP_PREVIEW_ENABLED=true, leaving APP_ACCESS_MODE closed, then run `npm run test:app:closed`. This verifies HTTP 404 preview denial despite the flag, closed redirects and callback safety. Landing smoke remains separate and mocks valid waitlist requests.

## Remaining technical work

Hosted Supabase setup/validation and email sign-in must be completed with owner configuration. Before expanding access, test two real approved workspaces and separate roles against hosted Supabase. Later: invitation email delivery/revocation UI, richer member profiles, profile editing, migrations-generated database TypeScript definitions, integration credentials vault, subscription lifecycle, async document ingestion/indexing and an atomic usage-reservation ledger before enabling any paid AI calls. Do not turn AI flags on as a substitute for implementing budgets.

Next product slice: provider-independent AI campaign draft -> review/editor -> controlled publishing -> participant actions/feedback. Release only when its entire permission and cost path is implemented.

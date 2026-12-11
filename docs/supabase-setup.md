# Supabase setup — owner steps

## Known project and Google OAuth preparation

Owner supplied project ref **wcekxmdvmtnuevgydyvf**, URL https://wcekxmdvmtnuevgydyvf.supabase.co and Google provider callback https://wcekxmdvmtnuevgydyvf.supabase.co/auth/v1/callback. Local Codex Supabase MCP registration and CLI OAuth login succeeded; this does not mean hosted schema, provider configuration or application API variables have been applied.

Google credentials are created in Google Cloud Console > Google Auth Platform > Clients > Create client > Web application. Configure Branding/Audience (External/Testing with chosen test users for private testing) and basic identity scopes. Use the current site origin https://www.actmodo.xyz, optionally the exact localhost origin for development. Authorized redirect URI in Google is the **Supabase** callback above. Copy Client ID and Client Secret into Supabase Authentication > Sign-in providers > Google. Do not commit/share the secret or put it in browser/Vercel client variables.

Separately, Supabase Auth URL configuration uses the **Actmodo** callback https://www.actmodo.xyz/auth/callback (plus explicit local callback when testing), not the Supabase callback. Keep .com pending until domain activation. Google/Discord buttons are implemented alongside email links; all share PKCE/getUser/private Early Access checks.

Owner reports Google and Discord providers configured. Discord Developer Portal redirect uses the same Supabase callback, with identify/email scopes. Provider secrets are stored only in Supabase, not .env or Vercel. Keep Allow new users to sign up disabled; OAuth does not have the email API's shouldCreateUser option. Invited users must use the same confirmed/approved email identity. Do not enable public registration to work around identity-linking issues; test with an approved account after deployment.

Local Supabase application variables were still empty at the latest check; Production may be configured separately. No hosted provider configuration was inspected/changed. The isolated browser harness verifies real server-action initiation, PKCE cookies, cancellation and email existing-account semantics using only loopback fixtures. No real provider consent or email delivery is claimed. Run npm run build, then npm run test:auth (local ports 3108/3109; temporary child-process settings, no .env changes, automatic cleanup).

Nothing has been created in your Supabase account by the agent. Use a Free project first; no paid services have been enabled. Do not paste passwords, secret/service-role keys or management tokens into chat/Git.

## 1. Create project and schema

1. Create a new Supabase project for Actmodo, choose the appropriate region and keep the generated database password private.
2. In SQL Editor run the complete committed migrations in order (`supabase/migrations/202612090001_foundation.sql`, then `supabase/migrations/202612090002_campaigns.sql`). They are transactional and create the application tables/RPCs/RLS (foundation + campaigns/budget ledger) without changing the marketing waitlist or creating users.
3. Alternatively, with Supabase CLI installed/authenticated: link the project and run `supabase db push`. Keep migrations in source control. Do not rerun a migration already applied via SQL Editor without reconciling CLI migration history.
4. Keep only public/graphql_public exposed in the Data API; do not expose private. No browser/service-role database client is needed.

## 2. Close public registration

In Authentication settings disable **Allow new users to sign up** (and anonymous sign-ins). Keep email auth enabled. Do not add public social/OAuth signup at this stage. The application has no signup form and also sets shouldCreateUser:false.

Set Auth Site URL to https://www.actmodo.xyz for production. Add the exact redirect https://www.actmodo.xyz/auth/callback. Add http://127.0.0.1:3000/auth/callback (or your actual local port) only for controlled local testing. Avoid wildcard production callbacks. Keep default magic-link template using ConfirmationURL for the PKCE flow; links should be opened in the same browser that requested them.

Use Supabase's test email delivery within its Free limits initially. It has restrictions and is not a production email service guarantee. Do not connect a paid SMTP plan without approval. Brevo domain authentication is a separate existing task; this release does not connect Brevo as the Supabase SMTP server.

## 3. Provision approved testers

Create the tester's email account through Supabase Authentication > Users > Add user (confirmed email, under owner control). Do not create a fictional production account to test. There is no public registration route. If your dashboard offers invitation instead of direct creation, complete its confirmation flow first and ensure email_confirmed_at is set.

Then use SQL Editor as the project operator to explicitly approve that email:

```sql
insert into private.early_access(email,enabled)
values (lower('YOUR_APPROVED_EMAIL'),true)
on conflict(email) do update set enabled=true;
```

Replace the placeholder before running. Keep the allowlist private and never commit real tester addresses. To revoke access:

```sql
update private.early_access set enabled=false
where email=lower('YOUR_APPROVED_EMAIL');
```

Workspace invitations do not grant application-level Early Access. Every invited teammate must have both a confirmed account and an explicit enabled grant. The owner can then save workspace invitations and the approved teammate accepts them at /app/invitations. Invitation creation does not send email yet.

## 4. Environment variables

Copy **Project URL** and **publishable API key** from Project Settings / API keys or Connect. The legacy anon key is also supported. Never use sb_secret or service_role: the app rejects them. No database password is used by the Next.js application.

Fill only the added empty entries in .env.local:

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
APP_ACCESS_MODE=invite-only
APP_AUTH_ORIGIN=http://127.0.0.1:3000
APP_PREVIEW_ENABLED=
```

APP_AUTH_ORIGIN must match the local URL and exact allowed callback. On Vercel put SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_ACCESS_MODE=invite-only in the intended environment. Leave APP_AUTH_ORIGIN unset in Production so SITE_URL controls it. Leave APP_PREVIEW_ENABLED unset; preview is local-only regardless. Redeploy. Do not overwrite existing Brevo variables, SITE_URL or credentials.

For a safe disabled deployment, keep APP_ACCESS_MODE blank/closed. Even with correct keys, the application stays closed. Do not open public access after connecting keys; only approved confirmed testers can enter.

## 5. Real verification after owner setup

1. Request a sign-in link at /app/login using an owner-approved email. Open it in the same browser. If it fails, check Auth URL configuration, the approved confirmed account, allowed redirect and email service limits.
2. Complete onboarding. Verify profile, workspace, owner membership, first project and audit events exist together.
3. Create a project, add a note/URL, reload and verify persistence. URL storage does not crawl/index its content.
4. Approve a second tester and test viewer/member roles in another workspace. Verify no data is visible cross-tenant and viewer writes are rejected.
5. Save a workspace invitation, sign in as the exact approved email and accept it. Confirm quota and expiry behavior.
6. Revoke an Early Access grant and verify protected routes/data are blocked even with an existing session.
7. Keep landing/waitlist checks separate. Do not create Brevo test contacts without separate permission.

Hosted login/PKCE/email and real persistence are **not yet verified** by the agent because credentials were not supplied. The SQL migration has been tested independently with embedded PostgreSQL; no external account configuration was inferred from those tests.

## Future .com migration

After IONOS and Vercel activation/owner approval, follow docs/domains.md. Update SITE_URL and Supabase Auth Site URL/redirect allowlist together. Remove obsolete APP_AUTH_ORIGIN overrides. Plan a fresh login on .com; cookies cannot transfer from xyz to com. hello@actmodo.xyz remains unchanged.

Official references: https://supabase.com/docs/guides/auth/server-side/nextjs, https://supabase.com/docs/guides/database/postgres/row-level-security, https://supabase.com/docs/guides/auth/auth-email-passwordless.

## Campaign Studio follow-up migrations

After `202612090001_foundation.sql` and `202612090002_campaigns.sql`, apply in order:

1. `supabase/migrations/202612100001_campaign_studio.sql` ? draft/public snapshot separation, published revisions, response context and review RPC.
2. `supabase/migrations/202612100002_workspace_logos.sql` ? requires Supabase Storage's existing `storage.buckets`/`storage.objects`; creates/configures the `workspace-logos` public bucket and restrictive owner/admin policies. The first new migration must run before this one.

3. `supabase/migrations/202612110001_empty_draft_snapshots.sql` ? permits saving an empty working draft while keeping the published snapshot intact; publishing an empty draft stays blocked.

Run each once through the Supabase SQL Editor or your migration workflow. Do not rerun already applied migrations. No new environment variables or service-role key are needed. Logos are public brand assets; never put private files in this bucket. The app accepts PNG/JPEG/WebP <=2 MB and uploads normalized WebP only.

Then test with an existing approved account: upload/remove a logo in Settings, create a campaign from a scenario, save, preview, publish, submit a controlled response and mark it reviewed. Saving after publication must leave the public version unchanged until another Publish. Verify another workspace and a viewer cannot mutate branding or review status. Database/browser fixtures do not prove live Storage/API access.

## MVP participation release migration

After all five prior files, apply `supabase/migrations/202612110002_mvp_participation.sql` once. It preserves existing responses, replaces the public submission RPC signature, adds consent/evidence/idempotency/version/rate checks, authorized aggregate reads and a read-only schema diagnostic. Keep app access closed during the database/deployment transition; old open participant tabs must reload. No new secrets or environment variables are required.

Run `npm run check:mvp` after applying it, then follow [MVP release and owner acceptance](mvp-release.md). The script never creates accounts, submissions or Brevo contacts. Readiness flags are intentionally available to anon callers and contain no participant/account information.

## AI draft pipeline migration (disabled by default)

Apply `supabase/migrations/202612110003_ai_draft_requests.sql` after the previous six files. It adds request reservation/completion/failure RPCs and updates read-only readiness metadata; it does not enable AI, modify plans/features or make provider calls. Provider/model/context-sharing/budget approval and per-workspace operator enablement are documented in [AI drafting](ai-drafting.md). Never increase allowances globally just to make a smoke test pass.

## Platform administrator migration

Apply `202612110004_platform_admin.sql` after the previous seven files. It adds guarded administration RPCs, private role/audit tables and schema version 8 readiness. It grants nobody administrator access automatically. Follow [Platform administrator bootstrap](platform-admin.md) for an existing confirmed owner account. No service-role key is needed.

## Audience and insights migration

Apply `supabase/migrations/202612110005_audience_insights.sql` after the previous eight files. It adds tenant-scoped grouping/reporting RPCs, RLS-protected notes/tags and schema version 9 readiness. No new env variables, external API or automatic migration. Run the SQL file contents, not Markdown. Follow [audience acceptance](audience-insights.md).

## Campaign Operations migration

Apply `supabase/migrations/202612110006_campaign_operations.sql` after the previous nine files. It adds response-intake fields, guarded mutation/copy RPCs, request-time public visibility/submission gates and schema-version-10 readiness. No cron, API key or new env required. Execute the SQL file contents, not Markdown. See [Campaign Operations](campaign-operations.md).

# Actmodo MVP release

This release targets an invite-only campaign MVP: workspace/project setup, project knowledge, campaign starters, editing/preview, deliberate publication, public participation, and team review/export. Public account registration, external AI calls, automatic social/on-chain verification, rewards and billing remain disabled or unimplemented. AI adapters are prepared behind explicit approval/configuration gates. Do not describe those as live capabilities.

## Release status — December 11, 2026

- Production landing responds successfully.
- Production `/app/login` currently shows the closed-access gate; this is not a launched application.
- Local server-only Supabase/Brevo variables are populated. Values were neither printed nor changed.
- A read-only call to `get_published_campaign` succeeded for a nonexistent campaign. This proves connectivity, not applied migration history.
- The new `mvp_readiness` function is not yet available on hosted Supabase, so the current release schema cannot be confirmed there.
- Supabase/Vercel connectors are unavailable in the current agent tool set; the connected browser host is also unavailable. No hosted migration, auth setting, account or production participant was changed by the agent.

## Database and deployment

Keep application access closed during the schema/deployment transition. Apply only migrations that have not already been applied, in this order:

1. `202612090001_foundation.sql`
2. `202612090002_campaigns.sql`
3. `202612100001_campaign_studio.sql`
4. `202612100002_workspace_logos.sql`
5. `202612110001_empty_draft_snapshots.sql`
6. `202612110002_mvp_participation.sql`
7. `202612110003_ai_draft_requests.sql`
8. `202612110004_platform_admin.sql`
9. `202612110005_audience_insights.sql`
10. `202612110006_campaign_operations.sql`

Use Supabase SQL Editor or the existing migration workflow, reconciling history rather than rerunning files. Migration 6 preserves existing responses and replaces the public submission RPC signature. Old open participant tabs must reload after the rollout. The manual campaign flow needs no new paid service, service-role key or environment variable. Real AI drafting additionally needs the explicitly approved settings in [AI drafting](ai-drafting.md); all remain disabled by default.

In Vercel **Production**, configure:

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
APP_ACCESS_MODE=invite-only
APP_AUTH_ORIGIN=https://www.actmodo.xyz
APP_PREVIEW_ENABLED=
```

Keep the existing Brevo variables and current site domain. A localhost `APP_AUTH_ORIGIN` belongs only in local development; it is rejected on Vercel. Redeploy after updating Production variables. Keep Supabase public signup and anonymous sign-in disabled; existing approved confirmed accounts need the private Early Access grant. OAuth callback settings are in [Supabase setup](supabase-setup.md).

Run `npm run check:mvp` locally with the existing `.env.local`. The default check includes local AI readiness because the original MVP requires AI generation; `npm run check:mvp -- --campaign-only` checks a clearly labeled manual pilot instead. It only checks local configuration, the read-only schema diagnostic, the public landing/login and private indexing protection. It does not sign in, retrieve contacts or create data. A failed check prints concrete operator actions without printing credentials.

## Owner acceptance flow

Use an actual owner-controlled, approved account and intentionally chosen test content. Automated tests never create real accounts or send real emails.

1. Sign in with the configured email/Google/Discord flow. Confirm an unapproved account does not gain application access.
2. Create/open a workspace, upload a logo and verify it persists after reload.
3. Save project context, choose a campaign starter and edit its steps. Preview on mobile and desktop.
4. After provider/budget/sharing approval, generate one AI draft following [AI drafting](ai-drafting.md); verify it uses only the selected project context, saves as a draft and consumes one approved unit. Then save and publish. Copy/share the public campaign URL in a separate browser context.
5. Edit the saved draft and confirm the published page does not change until Publish. A stale participant page must ask for reload after a new revision is published.
6. Complete required steps, optionally add task notes/evidence, agree to sharing and submit. Retry the same request after a network error: it must not create a second response.
7. Check the response in the team view; mark Reviewed or Needs follow-up. Test status filters, pagination, real counts and CSV download. A viewer cannot review or export; another workspace cannot read the responses.
8. Archive/move the campaign to draft and confirm its public URL no longer accepts participation.

Before inviting external testers, the owner must also resolve the existing privacy/terms placeholder and verify email delivery/provider configuration. No legal entity, retention period or email-delivery guarantee has been invented in code. This is a release requirement, not a claim that legal notices are already approved.

## Participation boundaries

- Responses are self-reported and manually reviewed. Task notes may contain text, links or test transaction hashes; they are displayed as escaped text, never automatically executed or fetched.
- Required-task membership, expected published revision, consent and bounded payloads are checked in the database. The browser uses an unguessable per-form request UUID for idempotent network retries. Reloading/new browsers can create a new response; this is not verified participant identity or Sybil prevention.
- Database-side limits: 20 new responses per minute per campaign and 10,000 total responses per campaign. Replays of the same valid request return the existing response ID without consuming another response. Limits are basic protection, not a comprehensive bot defense; campaigns expecting larger bursts need a deliberate adjustment and stronger controls.
- Review list: 20 responses per page, exact filtered counts. Dashboard/list counts are aggregated in SQL instead of relying on the Data API's default row limit.
- CSV: owner/admin/member only, private/no-store, up to 10,000 filtered rows streamed in 100-row batches. Every field is quoted and formula-leading characters are neutralized. Downloaded exports contain participant details; keep them out of Git and public shares.

## Evidence

`npm test` validates PostgreSQL migrations/RLS and submission/idempotency/version/consent/rate boundaries, plus CSV/validation/image/template helpers. `npm run build` then `npm run test:studio` exercises real Next UI/actions against a loopback-only synthetic backend, including participation, evidence, review/filter/pagination, streamed CSV above 4.5 MB, viewer denial, timezone differences and mocked AI generation with no external provider calls. These are local release checks; they do not replace the owner acceptance flow on hosted Supabase.

CSV uses a streaming Response so large exports are not assembled into one buffered Vercel response. Interrupted downloads must be retried. Implementation reference: [Vercel response-size guidance](https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions).

## Administration and analytics rollout

Follow [platform administrator bootstrap](platform-admin.md) after migration 8; no account is promoted automatically. Review [Google tag settings and activation](analytics.md) before setting `ANALYTICS_ENABLED=true` in Vercel Production. Confirm real permissions and GA4 Realtime separately from local fixtures.

Audience and Insights now require migration 9. Follow [audience/insights acceptance](audience-insights.md); no additional API or env setting is required.

Campaign window/copy controls require migration 10. See [operations acceptance](campaign-operations.md); no cron or additional API is required.

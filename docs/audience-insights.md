# Audience and campaign insights

## Release scope

Two workspace routes: `/app/w/:workspaceId/audience` and `/app/w/:workspaceId/insights`, with contact-group history at `/audience/:contactKey`. These are operational campaign features, not a completed Growth Intelligence AI module. No paid API, external contact enrichment, email sending, rewards, identity verification or automatic account approval is introduced.

Audience reads only submissions with recorded sharing consent. Nonempty contact strings are trimmed/case-folded for grouping inside one workspace. The opaque group key incorporates workspace ID; a blank contact gets a separate response-based group. Names alone never merge records. The latest name/contact is displayed. These groups may contain repeat submissions or someone claiming another person's contact. They are not verified people, unique users, authentication or reward eligibility.

The directory includes search by name/contact, fixed segments (all, has new responses, repeat responses, needs follow-up), tag filtering, exact counts and 20-row pagination. Profile history links to the original campaign and shows response/review/revision context, 20/page. Groups and segment counts derive from response records, not marketing tracking. Tags/notes do not grant permission to contact anyone or imply email marketing consent. This is separate from the Brevo platform waitlist.

Owner/admin/member can save shared internal notes (1,000 characters) and up to five unique lowercase tags (24 characters each; letters, numbers, hyphens). Empty fields clear their content. Viewers are read-only. Notes are shared with the workspace; do not store sensitive data. Concurrent saves currently use last-write-wins; there is no note revision history. Audit records the operation, not the note/contact contents. There is no bulk messaging/export or automatic merge/reconciliation pipeline.

## Insights semantics

- Workspace response/review/follow-up totals include historical responses, even older ones without explicit consent metadata. Audience excludes those older records. The two totals intentionally have different scopes.
- Daily submitted-response counts cover 30 UTC calendar dates, including today and zero days. They are not page views, sessions or conversion rates.
- Campaign performance shows exact response/review counts for up to 100 campaigns, most recent responses first. Overall totals are SQL aggregates over all workspace campaigns; they are not truncated by the Supabase REST row limit.
- Self-reported task completion uses each submission's saved task snapshot, grouped by campaign, published revision and task. Denominator is submitted responses containing that task. People who visited but did not submit are not measured. Show up to 200 task/revision rows; revisions are never mixed into one rate.
- GA4 visitor reports remain separate. Insights performs no external AI analysis, attribution or automatic social/on-chain verification.

## Deploy

Apply only unapplied migrations in filename order, with `supabase/migrations/202612110005_audience_insights.sql` after the existing eight. In SQL Editor run the SQL file contents (starting `begin;`), not this Markdown document. No new env variable or API key is needed. No hosted migration was performed by the agent.

Migration 9 adds a private grouping helper, RLS-protected audience annotations, narrow authorized read/write RPCs and schema-version-9 readiness metadata. No public/anonymous read/write or arbitrary service-role client. Existing workspace membership and Early Access checks apply in server pages/actions and RPCs; platform administrator status alone does not bypass tenant membership. Missing schema produces a real setup-unavailable state instead of invented data.

The helper has no client execution grant; all wrapper RPCs recheck workspace access. Annotation writes additionally validate bounds, tags and group existence, then append a non-PII audit event. Aggregates use workspace-scoped indexes already present on submissions; very large installations may later need incremental rollups. No full participant dataset is downloaded to the browser to calculate metrics.

## Acceptance

1. Apply migration 9 and open Audience/Insights with a permitted workspace account.
2. Submit a consented response through an owner-controlled campaign; verify directory/history and response totals. Repeat with the same contact, then with no contact: contact text groups merge, blank contacts remain separate.
3. Save notes/tags, reload, filter by tag/segment and follow the campaign link to review the underlying response. Verify follow-up segment updates after review.
4. Submit after republishing a changed campaign; task rows must retain separate revision denominators.
5. Viewer can read but cannot save; another workspace and anonymous RPC callers cannot access the data. Check another workspace with no results shows real empty states.
6. Verify long names/contacts/notes and mobile layouts, daily counts table and UTC labels. Keep exports, screenshots of real participant data and credentials out of Git.

Local PostgreSQL tests cover real SQL isolation/RLS, consent scope, normalized and blank grouping, annotations/bounds, pagination, exact aggregates and task revisions. Browser tests use synthetic loopback responses for navigation/search/filter/edit/pagination/viewer/setup and 320/390/768/1440 layouts. Neither is a claim that hosted migration or real participant acceptance has occurred.

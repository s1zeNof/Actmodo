# Platform administration

Route: `/app/admin`. This is platform administration, separate from workspace owner/admin roles. Only an existing confirmed Early Access account explicitly granted platform access by the Supabase project operator can enter. No account is promoted automatically.

## Bootstrap

Apply `supabase/migrations/202612110004_platform_admin.sql` after the previous seven migrations. In Supabase Authentication > Users identify the intended owner's existing confirmed account UUID. As the project operator, replace the placeholder and run:

```sql
begin;
insert into private.early_access(email,enabled)
select lower(email),true from auth.users
where id='REPLACE_WITH_OWNER_ACCOUNT_UUID'::uuid and email_confirmed_at is not null
on conflict(email) do update set enabled=true;
insert into private.platform_admins(user_id,enabled)
select id,true from auth.users
where id='REPLACE_WITH_OWNER_ACCOUNT_UUID'::uuid and email_confirmed_at is not null
on conflict(user_id) do update set enabled=true;
commit;
```

This does not create an Auth user, send email or reveal credentials. Do not paste real account UUID/email exports into Git. No real administrator grant was created by the agent.

Sign in normally and open `/app/admin`; approved administrators also get an administration link in the workspace account menu and workspace chooser. Missing schema or missing grant fails closed. Revoking Early Access also removes platform administration access. Operator-only role changes keep the UI from locking out an enabled platform administrator.

## Available operations

- Real platform counts: accounts/approved accounts, workspaces/projects, published campaigns, participant responses, AI units and failed AI attempts.
- Users: approve/revoke Early Access for existing confirmed accounts. No public signup or automatic invitation/email sending.
- Accounts: directory includes each account's workspace memberships, workspace names/IDs, workspace role and last sign-in. Early Access remains a separate platform access gate.
- Workspaces: inspect owner, members, roles, last sign-in, recent non-sensitive event names, campaign/project counts and AI attempt usage. Assign a plan, set optional per-workspace project/member/AI/campaign limit overrides, toggle the `ai_campaigns` feature and activate/suspend the workspace. A blank override inherits the plan. Suspending blocks workspace operations and public campaign reads/submissions.
- Plans: create and edit plan allowances from the UI. Plan changes affect every workspace assigned that plan unless that workspace has an override. AI allowances currently mean total draft attempts; they do not automatically reset and are not subscriptions or billing periods.
- Memberships: change non-owner roles between admin/member/viewer. Owner role is protected in the UI and database.
- Campaigns: archive to stop participation or return to draft. Republishing stays an explicit workspace editor action.
- Admin audit: actor, action, target and bounded change metadata. User email addresses, feedback content and API keys are not written to the administrative audit details.
- Integration configuration flags, with a direct link to Google Analytics. GA4 reporting API credentials are not connected; visitor graphs are not invented. This screen's platform counts come from SQL, not GA4.

Lists show 20 rows per page. Every mutation requires a review checkbox in the UI, rechecks administrator authorization on the server and repeats it in a narrow security-definer RPC with fixed search path. Private grant/audit tables have RLS and no client read/write grants. Administrator RPCs do not add a general tenant-RLS bypass or service-role client. Ordinary workspace owners/admins, viewers and anonymous users cannot call them successfully.

## Admin control plane migration

The owner reports applying `supabase/migrations/202612120001_admin_control_plane.sql` after migrations 1–10. This migration adds editable plan quotas, workspace overrides/status, checked role management, and expanded admin directory data. It also moves project/member/AI/campaign quota enforcement to plan values or workspace overrides. Hosted state was not independently queried by the agent.

Migration 12, `supabase/migrations/202612120002_admin_account_controls.sql`, adds account active/suspended status and account activity details. It is in preparation and has not been applied to hosted Supabase. Apply only after reviewing and completing local validation.

## Verification

PostgreSQL tests run the admin migrations and verify operator boundaries, account/workspace directory reads, membership and account controls, and suspension behavior. The local browser fixture verifies admin gates, controls, audit presentation, 320/390/768/1440 layouts and absence of Google scripts on private routes. These use synthetic accounts only and do not independently verify hosted behavior.

## Waitlist directory

`/app/admin/waitlist` requires the same platform grant before any Brevo request. It reads only BREVO_WAITLIST_LIST_ID with existing server-only credentials, descending contact creation order, 20/page, no-store and safe failure messages. Displays email/creation date only; no CSV, contact writes, mail or automatic account approval. No new migration is required. Dates are contact creation, not necessarily list-join dates; Brevo Contacts read permission is required. API reference: https://developers.brevo.com/reference/get-contacts-from-list . Local synthetic reader tests verify pagination, field stripping and safe failures; actual list delivery is not asserted.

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
- Workspaces: assign existing operator-defined plans and change the `ai_campaigns` workspace feature. Global provider/sharing approval flags and provider credentials remain separate; these controls do not enable a paid service by themselves or edit global plan limits.
- Campaigns: archive to stop participation or return to draft. Republishing stays an explicit workspace editor action.
- Admin audit: actor, action, target and bounded change metadata. User email addresses, feedback content and API keys are not written to the administrative audit details.
- Integration configuration flags, with a direct link to Google Analytics. GA4 reporting API credentials are not connected; visitor graphs are not invented. This screen's platform counts come from SQL, not GA4.

Lists show 20 rows per page. Every mutation requires a review checkbox in the UI, rechecks administrator authorization on the server and repeats it in a narrow security-definer RPC with fixed search path. Private grant/audit tables have RLS and no client read/write grants. Administrator RPCs do not add a general tenant-RLS bypass or service-role client. Ordinary workspace owners/admins, viewers and anonymous users cannot call them successfully.

## Verification

PostgreSQL tests run the real eighth migration and verify workspace-owner denial, explicit bootstrap, overview/directory access, audited mutations, protection of administrator accounts, moderation without republishing, anonymous denial and immediate loss of access after revocation. The local browser fixture verifies admin gate/UI/actions/audit, 320/390/768/1440 layouts and absence of Google scripts on private routes. These use synthetic accounts only; hosted operator bootstrap is still required.

## Waitlist directory

`/app/admin/waitlist` requires the same platform grant before any Brevo request. It reads only BREVO_WAITLIST_LIST_ID with existing server-only credentials, descending contact creation order, 20/page, no-store and safe failure messages. Displays email/creation date only; no CSV, contact writes, mail or automatic account approval. No new migration is required. Dates are contact creation, not necessarily list-join dates; Brevo Contacts read permission is required. API reference: https://developers.brevo.com/reference/get-contacts-from-list . Local synthetic reader tests verify pagination, field stripping and safe failures; actual list delivery is not asserted.

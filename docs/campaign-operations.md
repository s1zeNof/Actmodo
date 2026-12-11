# Campaign Operations

Requires migration 10: `supabase/migrations/202612110006_campaign_operations.sql`, after the previous nine. Run the SQL file contents beginning `begin;` in the existing migration workflow/SQL Editor, not this Markdown. No new environment variable, cron service, external API or paid service is required. The agent has not applied it to hosted Supabase.

## Publication and intake

The campaign editor contains an operations panel with saved-draft checks, UTC schedule fields, pause/limit controls and duplication. Viewers can inspect state/checks but cannot mutate or copy; owner/admin/member permissions are checked in the server actions and SQL RPCs.

Scheduling is a **request-time publication window**, not a delayed background job. The normal Publish action snapshots the currently saved draft immediately, increments its revision and stores `status=published`. A future start makes that snapshot unavailable publicly until the database clock reaches its start. The next public request then sees it; no cron call is needed. Saving later draft edits does not modify the scheduled snapshot. To change scheduled content, save and explicitly publish again. `published` in existing reports means a stored published status, not necessarily an open intake window; the operations panel shows scheduled/open/paused/ended/full separately.

- Blank start: available after Publish. Blank end: no deadline.
- Start is inclusive, end is exclusive. Future campaigns do not expose a public preview before their start.
- After the end, the published page remains readable, shows a closed notice and disables response submission. Draft/archive still remove public access entirely.
- Pausing closes response intake but retains the published brief. Unpausing does not override a future start, deadline or full cap.
- Limit is 1–10,000 total responses, including historical records. Lowering below the current total closes intake without deleting anything. Raising it can reopen intake if the other gates permit it. Existing 20/minute and 10,000/campaign hard limits remain.
- The controls apply immediately to a published campaign. Moving start into the future temporarily hides the page. A past end intentionally closes intake. UI mutation requires explicit review confirmation.
- Fields are explicitly UTC, independent of browser timezone, with seconds preserved. Date parsing rejects calendar normalization (for example February 30), offsets and malformed values. The DB independently validates finite timestamps, ordering and limits.

New submissions lock the campaign row, then check pause/window/limit in SQL; a direct RPC cannot bypass them. Write-time window checks use `clock_timestamp()` after the lock. Existing identical request replay returns its original response before the intake gates, so a successful submission retry is recoverable after a pause/deadline/full cap. This does not admit a new response. Retry of a draft/archived campaign still follows the existing status gate. An open browser page can become stale; submit-time SQL is authoritative and returns a safe error, while reloading shows the current public state.

## Launch checks

The checklist describes the **last saved draft**: at least one task, nonempty task title/instructions, and a deadline that has not passed. It does not certify content quality, privacy/legal text, external verification or AI provider setup. SQL also enforces task completeness and rejects republishing an already-ended window. Unsaved editor changes continue to disable the ordinary Publish control.

## Duplication

A confirmed copy creates a separate **manual draft in the same project**, with new task UUIDs and user-chosen title/unique handle. It copies saved campaign copy and current saved tasks, including an empty draft. It does not copy responses, published snapshot/revision, intake schedule, pause, annotations or AI request records. It does not call AI and cannot bypass the workspace's existing 25-campaign cap.

The copy form sends one request UUID. A workspace lock and scoped unique request index make an identical retry return the existing copy rather than create another. Mismatched reuse is rejected. Source is locked while reading its saved content. If a network/confirmation error occurs, retry the same form before starting another copy. Later editing/deleting the created copy is not a general-purpose replay/history mechanism.

## Acceptance and limits

1. Apply migration 10 once after prior migrations; reload a permitted campaign editor. Missing schema shows a real setup notice and leaves the existing editor available.
2. Save a complete draft, set a future UTC window and Publish. The public URL must be unavailable before start; the saved snapshot is the one that becomes visible.
3. Open a campaign, pause it, set a past end, then use a small cap. Verify public paused/ended/full notices and direct RPC rejection for new submissions.
4. Retry a previously successful request during a pause: it must return the same stored submission, without duplicates or consuming an extra response slot.
5. Copy the saved campaign and verify a new draft/tasks with no responses, schedule or publication. A duplicate handle or full workspace cap must fail without a partial copy.
6. Viewer, cross-workspace and anonymous mutations must fail. Check UTC input in a non-UTC browser and mobile controls. Review actual hosted behavior before admitting beta users.

Local SQL tests cover real migration behavior, isolation, copy/retry semantics, visibility/intake gates, cap enforcement, task readiness and anonymous/viewer denial. Synthetic loopback browser tests cover forms, public states, draft-copy redirect and responsive layouts. They do not prove hosted deployment or create real participants.

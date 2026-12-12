# Actmodo Application Guide

**Updated:** 12 December 2026. This guide describes the implementation in the repository, not features that are only planned.

## What a Campaigns URL means

A URL such as `/app/w/<workspaceId>/campaigns` is the campaign page **inside one specific workspace**. `<workspaceId>` is the workspace's technical identifier, so it appears as a UUID in the URL. For example, the shared link containing `8379877d-...` opens Campaigns for that workspace. It is not a feature name or a malformed route. The server still checks the signed-in account and its role.

## The main workflow

1. Create or select a workspace.
2. Create a Project for a product, protocol, or community.
3. Add Knowledge with concise project facts and notes.
4. In Campaigns, create a draft from a scenario or, when all AI gates are satisfied, ask AI to draft one.
5. Review and edit tasks, intake dates, and response limits.
6. Explicitly publish the campaign and share its public participation link.
7. Review submissions in the campaign editor, Audience, and Insights.

## Workspace sidebar

### Overview — `/app/w/<workspaceId>`

The workspace home. It shows setup progress, counts for projects, Knowledge sources, members, published campaigns and responses, AI readiness, and recent activity. It links to the next setup step. It is a concise workspace dashboard, not traffic analytics.

### Projects — `/app/w/<workspaceId>/projects`

Lists and creates projects in the workspace. Each Project keeps context for one product separate. A project detail page (`/projects/<projectId>`) shows and accepts its Knowledge notes and links. Projects do not automatically connect GitHub, a website, or on-chain data yet.

### Campaigns — `/app/w/<workspaceId>/campaigns`

Lists campaigns and opens the campaign builder. Current manual starters cover community onboarding, product feedback, testnet exploration, learning, and a blank campaign. Users set a goal and create an editable draft. Optional AI drafting uses the chosen Project and its saved context.

The campaign detail route (`/campaigns/<campaignId>`) edits tasks, reviews responses, sets start/end times, pauses intake, caps responses, duplicates a campaign into a new draft, and explicitly publishes a version. A published campaign has a public `/p/<workspaceSlug>/<campaignSlug>` URL. Editing a published campaign does not change its published snapshot until it is explicitly published again.

**Why the AI notice appears:** global server configuration must be enabled; `ai_campaigns` must be enabled for this workspace; and its plan must have `ai_request_limit > 0`. The owner's local `.env.local` currently has OpenRouter, a model, and global flags configured, but the UI still reports AI as disabled. The likely cause is the workspace feature toggle or a plan with zero AI units. Open `/app/admin` → **Workspaces**, locate the workspace, assign a plan with an AI allowance greater than zero, set `Workspace AI feature: Enabled`, and confirm the change. These controls update the connected Supabase workspace, not a local database copy.

Real generation also requires migration [202612110003_ai_draft_requests.sql](../supabase/migrations/202612110003_ai_draft_requests.sql), applied after all earlier migrations in filename order. If it is missing, enabling the feature can reveal the form, but server-side reservation or saving will fail with a setup error.

### Audience — `/app/w/<workspaceId>/audience`

Groups responses whose participants consented to share contact text. It provides search, segments for new/returning/follow-up groups, tags, response history, team notes, and detail pages. A contact is self-reported, not a verified identity or marketing-email consent. Responses without a contact remain separate.

### Insights — `/app/w/<workspaceId>/insights`

Shows response and review counts, daily response activity for the last 30 days (UTC), campaign results, and task completion. These are database metrics, not page views, verified unique users, or GA4 conversions. The Audience/Insights migration is required.

### Knowledge — `/app/w/<workspaceId>/knowledge`

Shared project context: text notes and URL references, up to 50 sources per workspace. URLs are saved as references; the app does not crawl pages, index them, or create embeddings yet. With explicit user consent, AI drafting can receive the Project description and excerpts from saved sources.

### Team — `/app/w/<workspaceId>/team`

Lists members and invitation history. Owners/Admins can create invitations by email with `member`, `viewer`, or `admin` roles. In this release, the app does not send invitation email automatically: invitees must already have a confirmed and approved Early Access account, then accept at `/app/invitations`. Invitations reserve a seat and expire after seven days.

### Settings — `/app/w/<workspaceId>/settings`

Owners/Admins can change the workspace name and logo. The page shows the current role, project/member usage, Knowledge source count, and AI allowance/status. It does not manage Vercel or global API keys.

## Other application pages

- `/app` — selects an accessible workspace and links to workspace creation, invitations, and Platform administration.
- `/app/onboarding` — creates a workspace and first Project after sign-in.
- `/app/invitations` — shows valid invitations sent to the signed-in, confirmed email address.
- `/app/admin` — private Platform administration for separately granted platform-admin accounts: overview, Early Access approval, workspace plans and AI feature, campaign moderation, and an audit trail. A workspace-admin role alone does not grant access here.
- `/app/admin/waitlist` — read-only view of contacts in the configured Brevo list; waitlist membership does not grant app access.
- `/app/preview` — a local, read-only layout preview with no backend session or saved data. It cannot make a real AI request.
- Public campaign `/p/<workspaceSlug>/<campaignSlug>` — participants view the published snapshot, complete tasks, and submit responses; the server enforces schedule, pause, and response cap.

The top bar includes search across page/project names, a short recent-event list, and the account menu. Search does not search every database text field.

## Planned modules

These appear in the sidebar as `Planned` and do not yet have active routes:

- **Testnet Lab** — guided test scenarios and test-network checks.
- **Learning flows** — sequenced learning experiences for users and communities.
- **Growth Intelligence** — deeper recommendations and campaign analysis beyond the current basic Insights.
- **AI agents** — specialized assistants with controlled permissions.
- **Integrations** — connections to external Web3 and work services.

These are not currently available product capabilities. Scope and order may change based on MVP learning.

## Security and testing

- Never paste API keys into chat, docs, or Git. Local secrets belong only in `.env.local`, which Git ignores.
- `npm run dev` loads `.env.local`, but Supabase requests go to the project named by `SUPABASE_URL`. A local website does not imply a local database; data may be written to hosted Supabase.
- One AI attempt reserves one workspace usage unit even if the provider fails. Use synthetic/public context for the first test.
- A real AI request sends the selected Project's name/description and excerpts from up to five of its sources to OpenRouter. Participant responses are not sent.
- Apply all SQL migrations in filename order. See [Supabase setup](supabase-setup.md) and [AI setup](ai-drafting.md).

# Campaign Studio

The owner authorized the next campaign slice after reviewing Domino. Actmodo keeps its own approved light/lime design. The immediate goal is a complete campaign workflow, not an arbitrary-code app builder.

## Workflow

1. Create a workspace, optionally with a logo. Existing workspaces manage logos in Settings. Only owners/admins can change branding.
2. Open Campaigns and choose a project and one of five starters: Community onboarding, Product feedback, Testnet exploration, Learning campaign or Blank campaign.
3. Edit campaign copy and up to 12 Learn/Test/Action/Feedback steps. Scenario drafts use saved project description/material titles; they do not call an AI model or fetch material URLs.
4. Review current edits in Live preview. Mobile changes the preview width. Intro and task components are shared with the public page. Participation is disabled in preview.
5. Save the draft. Publish uses the last saved draft; unsaved editor changes disable the publish button. Publish snapshots the copy, public handle and task IDs together and increments the revision. Saving future edits does not change the public page. Moving to draft or archiving removes public access.
6. Share `/p/:workspaceSlug/:publishedCampaignSlug`. Participants self-report task completion and feedback; this is not automatic social/on-chain verification. Required steps are validated against the published snapshot. A participant with an outdated page may need to reload after republishing.
7. Review responses in the editor, 20 per page, with status filters and exact totals. New submissions retain their published revision and task snapshot, explicit consent timestamp and optional task notes/evidence. Owner/admin/member roles can export up to 10,000 filtered responses as private CSV. Set New, Reviewed or Needs follow-up; these are review labels, not a verified reward/payment mechanism. Viewer roles cannot review or modify campaigns.

## Branding and storage

PNG/JPEG/WebP images up to 2 MB are decoded with a 16-million-pixel limit, rotated and resized to at most 512 px, then re-encoded as WebP without original metadata. SVG and invalid files are rejected. The browser shows a selected-image preview; validation is repeated on the server.

Supabase's `workspace-logos` bucket is public because logos are public brand assets. Object names use workspace UUID / unique image UUID. Storage insert/read/delete policies and the logo pointer RPC require owner/admin membership and Early Access. No service-role client is used. Replacements upload a unique file, save the pointer, then remove the previous object; cleanup failure/interruption may leave an unreferenced object. Do not use this bucket for participant/private uploads.

If onboarding creates the workspace but the logo upload fails, the user lands in Settings with a retry message; it does not create a second workspace on retry.

## Deployment and verification

Apply all migrations in filename order, following [Supabase setup](supabase-setup.md). The Storage migration requires the real Supabase Storage schema. No new environment variables, paid AI providers, DNS changes or third-party subscriptions are required.

`npm test` covers actual PostgreSQL migration/RLS behaviour in PGlite with synthetic auth/Storage scaffolding plus image/template validation. `npm run build` then `npm run test:studio` exercises real Next UI/actions against an isolated loopback fixture. The fixture is not a production backend and is not evidence that hosted Storage/auth is configured.

Pre-migration submissions cannot recover task versions that were already overwritten. Their backfill is best-available migration-time context and revision 0. New submissions have exact snapshot context. There is no public draft URL, full version-history restoration, arbitrary code runtime, automated reward verification or external AI generation in this slice.

MVP release migration and participant request/version/rate boundaries: [MVP release](mvp-release.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Actmodo shared instructions (all agents)

Read docs/agents/README.md and linked memory before work. Preserve approved landing design, colors, styling and animations. Update STATUS.md and CHANGELOG.md after meaningful changes. Never commit secrets, .env files or participant data. Current scope is production landing/Brevo; /app follows launch setup.

Live: https://www.actmodo.xyz on Vercel; xyz DNS/mail at Hostinger. actmodo.com is pending IONOS review: no .com redirects yet. SITE_URL in lib/site.ts owns canonical origin; use publicUrl for absolute links and future callbacks. Contact remains hello@actmodo.xyz. Read docs/domains.md before domain changes.

Brevo list, attributes and Production variables are configured per owner; sender authentication is pending. Never create production test contacts without explicit permission. npm run check:waitlist is read-only. Preserve existing .env.local secrets. Do not start /app until explicitly requested.

src/mockups includes private account screenshots and must not be staged. Only reviewed public/brand assets are deployable. Supplied wordmark/icons are provisional, not final approval. Preserve all other landing styling and animations.

Follow docs/interactions.md for smooth state transitions, hover/focus colors, mobile navigation, real loading/error states and future routing. Respect reduced motion; do not introduce fake page loaders or start /app without a request.

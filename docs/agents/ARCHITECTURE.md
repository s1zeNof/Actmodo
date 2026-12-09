# Architecture

Next.js App Router, TypeScript, Tailwind, Framer Motion, Lucide, Radix/CVA Button; Node 22.x and npm lockfile. Read installed guides in node_modules/next/dist/docs.

- app/page.tsx renders the approved components/landing.tsx. app/globals.css preserves its design; only logo-specific sizing is added.
- lib/site-config.ts validates/constructs site configuration and local-only absolute public links. lib/site.ts consumes server-side SITE_URL (default https://www.actmodo.xyz), exports publicUrl and explicit origin validation. lib/brand.ts owns the independent contact email.
- app/layout.tsx, app/robots.ts and app/sitemap.ts consume SITE_URL. Social image public/og.png is domain-neutral. Preview indexing remains disabled.
- app/api/waitlist/route.ts wraps lib/waitlist.ts: bounded JSON, origin/email/consent/honeypot checks, server-only Brevo upsert with timeout; no disk fallback or personal-data logs.
- .env.local is local-only; .env.example documents Brevo key/list and optional SITE_URL.
- scripts/check-waitlist.cjs performs GET list metadata and attributes only; no contacts retrieval or writes.
- public/brand has reviewed SVG source; scripts/generate-icons.cjs uses sharp to generate icon.svg, favicon.ico and apple-icon.png. Original src/mockups remains local/ignored.
- tests cover site migration/origin rules and mocked Brevo behavior. scripts/smoke.cjs mocks form submissions and checks responsive UI, metadata and asset endpoints.
- docs/domains.md covers Vercel/DNS migration, email preservation, future auth callback/cookie review and rollback.

No /app, auth, database, campaign backend or billing is implemented. Framework app/ directory is not the future /app URL. Auth callback paths are examples only, not existing routes.

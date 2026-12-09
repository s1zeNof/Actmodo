# Architecture

Next.js App Router, TypeScript, Tailwind, Framer Motion, Lucide, Radix/CVA Button. Node 22.x, npm lockfile. Read installed Next.js guides in node_modules/next/dist/docs.

- app/page.tsx renders components/landing.tsx.
- app/globals.css: approved responsive visual system.
- app/layout.tsx, lib/site.ts, app/robots.ts, app/sitemap.ts, public/og.png: SEO.
- app/api/waitlist/route.ts: Node serverless POST wrapper, 15-second budget.
- lib/waitlist.ts: bounded JSON stream, origin/email/consent/honeypot validation, Brevo contact upsert with 8-second timeout. No disk writes, client secrets or personal-data logs.
- tests/waitlist.spec.ts: mocked provider contract/error tests.
- scripts/smoke.cjs: production browser checks, mocked form requests and read-only SEO checks.
- Root README and .env.example document Brevo fields and server variables.
- Framework directory app/ differs from future /app URL, which belongs under app/app/.

No SaaS auth, database, campaign execution or billing is implemented. Landing interfaces are concept previews.

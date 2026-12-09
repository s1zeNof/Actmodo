# Current state

Updated: 2026-12-09 (Europe/Kyiv).

## Confirmed by owner

- Landing approved; preserve design/colors/motion. Provisional supplied logo/icon replacement is authorized but not final logo approval.
- Source: https://github.com/s1zeNof/Actmodo, main; local D:/My IT Projects/Actmodo.
- Vercel deployed successfully; xyz DNS at Hostinger. Live https://www.actmodo.xyz.
- Contact hello@actmodo.xyz remains unchanged during any website migration.
- Brevo Free, Actmodo Waitlist list, all four attributes, Contacts > All API key and both Production variables configured. Sender authentication still in progress.
- actmodo.com ordered through Brevo / Entri / IONOS; IONOS review pending. Intended future primary domain, not active yet.

## Implemented

- Central SITE_URL config defaults to the actual www.xyz production address; no .com redirects. SEO/public URLs/source/origin helpers share it.
- Local .env.local created only if absent, ignored by Git. Existing secrets preserved. Local Brevo values are not supplied by the agent.
- Read-only npm run check:waitlist checks list metadata and contact attribute definitions without retrieving/creating contacts.
- Reviewed provisional dark wordmark by default, lime wordmark only in the dark compact header; SVG/ICO/Apple icons from owner assets. Raw src/mockups is ignored because it contains archives/account screenshots.
- Domain migration/auth callback runbook: docs/domains.md.
- Interaction rules: docs/interactions.md. Header logos crossfade; mobile menu animates and supports Escape/focus restoration and desktop reset. Form has busy/spinner/status/timeout/retry states; reduced motion is supported.

## Verification boundaries

Read-only live checks confirm xyz redirects to www.xyz and landing/robots/sitemap are reachable. No production test contacts are authorized. Live Brevo writes and private Vercel values are not verified. Unit/browser tests use mocks. Local readiness check requires owner-filled credentials.

Latest checks: TypeScript/build/formatting, 34 unit tests, responsive browser smoke and icon endpoints pass. Production invalid email and missing-consent requests returned 400 before any provider call. Local read-only Brevo check reports missing credentials as expected.

## Remaining owner tasks

Complete Brevo authentication, optionally permit an owner-controlled persistence test, final logo approval, legal content/social accounts, await IONOS and connect .com to Vercel before approving migration. /app is explicitly out of scope until a new request.

# Changelog

## 2026-12-09 - Production preparation

- Preserve landing visuals; contact changed to hello@actmodo.xyz.
- Add canonical/OG/Twitter SEO, share image, robots, sitemap and preview noindex.
- Replace filesystem waitlist with Brevo server-side integration and explicit errors.
- Add provider contract tests, browser success/error checks, runtime pin and deployment guide.
- Establish shared agent memory.
- Validation passed: TypeScript, production build, formatting, 21 mocked Brevo tests and production browser smoke (desktop/mobile 320/390/768, form success/error, FAQ, tabs, SEO endpoints, social image, no page errors).
- No live Brevo call was made: owner credentials are not configured. Production setup remains pending owner.
- Source pushed to GitHub main and remote SHA verified: e9d2e83c38aeed4c4911a3b7fa0f144e94d1431a. Staged-file audit excluded secrets, local environments, participant exports and build/dependency artifacts.

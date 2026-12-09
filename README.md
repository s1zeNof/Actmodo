# Actmodo

Approved landing: https://www.actmodo.xyz | Contact: hello@actmodo.xyz
Repository: https://github.com/s1zeNof/Actmodo
Preserve approved layout, colors, typography and animations. Only the provisional logo/icon has been updated from owner-supplied assets.

## Current infrastructure

Vercel deployment is live. Hostinger manages xyz DNS and the hello@actmodo.xyz mailbox. Apex actmodo.xyz currently redirects to www.actmodo.xyz; the default canonical follows that actual destination.

Per owner: Brevo Free, Actmodo Waitlist list, four attributes, Contacts > All API key and Production variables are configured. Sender domain authentication is in progress. Live contact persistence has not been verified by an agent; never create production test contacts without explicit owner permission.

actmodo.com was ordered through Brevo / Entri / IONOS and is pending IONOS review. It is the intended future primary domain, not active production configuration. No redirects to .com are configured by this code. Email remains hello@actmodo.xyz.

## Local development and variables

Use Node.js 22.x and npm. Run `npm ci`, fill `.env.local`, then `npm run dev` and open http://127.0.0.1:3000. Production locally: `npm run build`, then `npm start`.

.env.local has been created with blank Brevo entries if missing. Never overwrite an existing file or print its values. Git ignores all .env files except the blank .env.example template.

| Variable               | Purpose                                                                       |
| ---------------------- | ----------------------------------------------------------------------------- |
| BREVO_API_KEY          | Required for contact persistence, server-only Brevo API v3 key                |
| BREVO_WAITLIST_LIST_ID | Required positive numeric ID of the dedicated list                            |
| SITE_URL               | Optional non-secret HTTPS primary origin; defaults to https://www.actmodo.xyz |

Never prefix Brevo variables with NEXT_PUBLIC_. Build requires no secrets. Without valid Brevo configuration the form returns 503, not false success; there is no disk fallback.
SITE_URL is resolved at build time for SEO; redeploy after changing it. Keep it unset or on the current xyz URL until .com is approved and serving HTTPS.

## Vercel

Framework Next.js; repository root; Node 22.x; branch main; install npm ci; build npm run build; default Next.js output (no static export).
Both Brevo variables are already configured in Production per owner. After pushing verify the automatic deployment. Preview should use a separate test list/key or no Brevo values. VERCEL_ENV disables preview indexing. Keep Deployment Protection enabled; robots is not access control.

## Brevo setup and read-only readiness

The existing required checkbox uses single opt-in. Server POST /api/waitlist upserts via /v3/contacts with updateEnabled and the configured list. Existing blacklist/unsubscribe status is not reset. Consent fields:

| Attribute               | Type    | Meaning                        |
| ----------------------- | ------- | ------------------------------ |
| ACTMODO_CONSENT         | Boolean | Explicit early-access consent  |
| ACTMODO_CONSENT_AT      | Text    | Latest ISO UTC timestamp       |
| ACTMODO_CONSENT_VERSION | Text    | early-access-v1                |
| ACTMODO_SOURCE          | Text    | Configured public waitlist URL |

These attributes must exist; Brevo may ignore unknown/mistyped attributes. Repeat submissions update latest consent, not an immutable audit trail. No confirmation email, double opt-in or welcome automation is sent by this integration.

After filling local credentials run `npm run check:waitlist`. This makes GET requests for list metadata and attribute definitions only. It never retrieves or changes contacts and never prints keys. Read-only checks cannot prove write access. Missing credentials produce an explicit configuration message.

Production secrets are not inspectable from page HTML. Agent checks use read-only pages and invalid input rejected before Brevo. Actual end-to-end persistence remains unverified until the owner permits a controlled submission. When permitted, use an owner-controlled email and inspect membership/consent fields in Brevo.

Finish sender hello@actmodo.xyz verification/domain authentication for future emails. This is separate from contact storage. Future campaigns need unsubscribe handling. Application code does not log contacts, API keys or provider error bodies. Provider/network failures show a retryable generic error. Configure a Vercel Firewall rate limit for POST /api/waitlist using your plan's capabilities before promotion; honeypot/input/origin checks are not distributed bot protection.

## Domains and future auth

Read [docs/domains.md](docs/domains.md). lib/site-config.ts validates SITE_URL; lib/site.ts exports SITE_URL, SITE_HOSTNAME, publicUrl(path) and origin validation. SEO metadata, canonical, Open Graph, sitemap, robots and Brevo source use this configuration. New public links and future auth callbacks must use publicUrl, never hardcoded hosts or request Host headers.

The default follows www.actmodo.xyz; xyz aliases are allowed origins. .com becomes allowed only when SITE_URL is deliberately changed. Local/protected-preview requests may use their exact own origin. No automatic domain redirects are introduced. Contact email is independent in lib/brand.ts. The social share image is domain-neutral.

Future auth is not implemented: provider callback/logout allowlists, trusted origins, cookie domain and invitation/reset links must be reviewed when auth is added. Cookies cannot be assumed to transfer from xyz to com.

Preserve Hostinger mailbox MX/SPF/DKIM/DMARC. Configure future .com DNS at its actual authoritative DNS provider using exact Vercel values. Do not assume Hostinger manages the IONOS domain. Do not reset xyz DNS or replace nameservers to connect the website. Do not add duplicate SPF policies.

## Brand assets

src/mockups contains local candidates, archives and an account screenshot and is ignored by Git. Only reviewed public/brand assets are published. The dark wordmark is used by default; only the compact scrolled header uses the supplied lime variant on a dark background. Both remain provisional, not final logo approval. The loop symbol provides the lime SVG, ICO and Apple icons. Other mockups are not inserted into the approved landing.

`npm run brand:icons` regenerates app/icon.svg, multi-resolution app/favicon.ico and app/apple-icon.png from public/brand/icon.svg. scripts/generate-og.cjs regenerates the domain-neutral social image against a local production server.

## Validation

```sh
npm run typecheck
npm test
npm run format:check
npm run build
npx playwright install chromium
# Separate terminal after build:
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100
# Then:
npm run test:smoke
```

Provider tests mock Brevo. Browser smoke mocks successful/failed submissions (never creates contacts), tests UI/mobile/SEO and icon endpoints. Screenshots/test artifacts are ignored. After deployment verify canonical, og:url, robots, sitemap, contact and HTTPS.

## Agent handoff and next tasks

Read AGENTS.md and [docs/agents/README.md](docs/agents/README.md). Update shared Markdown memory after meaningful work. Finish Brevo authentication, controlled waitlist verification with permission, legal content, social accounts and final logo approval. Migrate .com only after activation and owner approval. Do not start /app without a new explicit request.

## Official references

- https://vercel.com/docs/environment-variables
- https://vercel.com/docs/domains/working-with-domains/add-a-domain
- https://developers.brevo.com/reference/create-contact
- https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/

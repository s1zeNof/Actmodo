# Actmodo

Approved landing: https://actmodo.xyz | Contact: hello@actmodo.xyz
Repository: https://github.com/s1zeNof/Actmodo
Preserve the approved design, palette, typography and animations.

## Local development

Node.js 22.x and npm. Run `npm ci`, copy `.env.example` to `.env.local`, fill the two server-only variables, then `npm run dev`. Open http://127.0.0.1:3000.
Production locally: `npm run build`, then `npm start`.
Builds do not require secrets. Without Brevo configuration waitlist returns 503 and the UI shows an error. There is no filesystem fallback.

## Vercel deployment

1. Import `s1zeNof/Actmodo`; Production Branch: `main`.
2. Framework: Next.js; Root Directory: repository root; Node.js: 22.x.
3. Install: `npm ci`; Build: `npm run build`; keep default Next.js output settings. Do not select static export.
4. Add the variables below to Production, then deploy. For Preview use a separate test list/key or leave them unset to prevent collecting real contacts.
5. Add `actmodo.xyz` in Settings > Domains. Optionally add `www.actmodo.xyz` and redirect it to the apex domain.
6. Redeploy after changing environment variables.

| Variable                 | Purpose                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `BREVO_API_KEY`          | API v3 key, server-only; use sensitive storage where available |
| `BREVO_WAITLIST_LIST_ID` | Positive numeric ID of the dedicated Actmodo list              |

Both are required for a working waitlist. Never prefix them with `NEXT_PUBLIC_`. Never commit `.env.local` or paste keys into docs. No SMTP password, public API key or filesystem path is needed.

Vercel supplies `VERCEL_ENV`. Preview/development deployments emit noindex metadata and disallow crawling; production targets https://actmodo.xyz. Keep Vercel Deployment Protection enabled for previews. Robots is not access control.

## Brevo setup

1. Create a dedicated **Actmodo Waitlist** list and note its numeric ID.
2. Create these exact contact attributes before accepting submissions. Brevo can ignore unknown/mistyped attributes: verify them on a real test contact after launch.

| Contact attribute         | Brevo type | Meaning                              |
| ------------------------- | ---------- | ------------------------------------ |
| `ACTMODO_CONSENT`         | Boolean    | Early-access update consent          |
| `ACTMODO_CONSENT_AT`      | Text       | Latest submission timestamp, ISO UTC |
| `ACTMODO_CONSENT_VERSION` | Text       | `early-access-v1`                    |
| `ACTMODO_SOURCE`          | Text       | Landing waitlist URL                 |

3. Generate an API v3 key under SMTP & API / API Keys and enter it in Vercel, never GitHub/client code.
4. Verify sender **Actmodo <hello@actmodo.xyz>** and authenticate the domain using the DNS records Brevo displays.
5. The endpoint upserts via `POST https://api.brevo.com/v3/contacts`, adds the configured list and preserves blacklist/unsubscribe status. Repeat submissions update latest consent; this is not an immutable audit log.
6. **Single opt-in** uses the existing required checkbox. No emails, double opt-in or welcome automations are sent/created by this integration. Set those up separately if needed. Future marketing campaigns must include unsubscribe handling and respect Brevo blocklists.
7. Before public traffic, configure a Vercel Firewall rate limit for POST `/api/waitlist` using your plan's capabilities. Input limits, origin checks and honeypot are included; they do not replace distributed abuse protection.

No contact bodies, keys or provider errors are logged by the application. Provider failures/timeouts return generic 503 for retry. Brevo holds contacts, not the Vercel filesystem.

## Hostinger DNS and mailbox

Keep registration/DNS at Hostinger. Add/change apex and optional www web records using the exact values Vercel displays for this project. Do not copy an IP from an old tutorial.

Preserve mailbox MX, SPF, DKIM and DMARC for hello@actmodo.xyz. Add Brevo verification/DKIM records as provided. Do not create two SPF TXT records at the same hostname; follow provider instructions if merging is necessary. Do not reset the zone or replace nameservers to connect the site.

Wait for Vercel DNS validation and HTTPS. Verify sending/receiving email still work. If restrictive CAA records exist, follow Vercel certificate guidance.

## SEO and launch checks

Canonical, Open Graph, Twitter large image and metadata target actmodo.xyz. `public/og.png` is a static 1200x630 share image, separate from landing UI. `/robots.txt` allows the production landing and excludes API/future app paths. `/sitemap.xml` lists only the existing public landing.

After deployment check HTTPS, domain redirect, mailto contact, metadata, robots, sitemap and social image. Submit one address you control; verify Brevo membership and consent fields. Test duplicate submission and retry behavior before promotion.

Legal/social footer placeholders remain pending. Supply approved privacy/terms content and actual social URLs before promoting the public waitlist. No policies, legal identity or social accounts were fabricated.

## Validation

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
# Separate terminal after build:
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100
# Then:
npm run test:smoke
```

Unit tests mock Brevo and cover persistence, repeats, validation, consent, configuration, provider failures and payload bounds. Browser smoke mocks submissions (no synthetic contacts are sent) and checks mobile/desktop, UI interactions and SEO. Screenshots/test artifacts are ignored.

## Agent handoff

Read AGENTS.md and [docs/agents/README.md](docs/agents/README.md). Shared Markdown memory works for any AI assistant; update it after meaningful work.
Next sequence: deploy landing, configure/test Brevo, domain, social accounts, then `/app`. SaaS/auth/database are not implemented here.

## Official references

- https://vercel.com/docs/environment-variables
- https://vercel.com/docs/domains/working-with-domains/add-a-domain
- https://developers.brevo.com/reference/create-contact
- https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/

# Domain configuration and migration

Current website: https://www.actmodo.com. Owner confirms .com activation; a read-only check found actmodo.com redirects to www.actmodo.com (HTTP 200). At the check, deployed canonical still referenced xyz. Code now defaults to www.actmodo.com; review Production SITE_URL/APP_AUTH_ORIGIN and redeploy. Contact remains hello@actmodo.xyz at Hostinger.

## One origin configuration

SITE_URL is server-side non-secret configuration in lib/site.ts, validated by lib/site-config.ts. Unset/blank defaults to https://www.actmodo.com. Must be HTTPS without credentials, path, custom port, query or hash. Static SEO requires redeployment after a change.

Metadata/canonical/Open Graph/Twitter, sitemap, robots, waitlist consent source and allowed origins derive from it. Use publicUrl('/path') for new absolute public links and future auth callback URLs; never derive trusted links from a request Host header. The helper rejects external URL inputs, but is not an arbitrary user redirect validator. Contact email is independent in lib/brand.ts. The social image contains no hostname.

Allowed origins include canonical and legacy xyz apex/www aliases. The canonical www.com, com apex and legacy xyz origins are explicitly accepted. Local and protected Vercel previews may use their exact own request origin. No wildcard suffix matching or arbitrary production hosts. Missing Origin remains accepted for non-browser clients; origin checks are not authentication or bot protection.

## Migration checklist (domain is now activated)

1. Wait for IONOS ownership confirmation/access. Check promotional renewal date and price in the account; agents have not verified those terms.
2. Add actmodo.com and optional www alias to the existing Vercel project. Configure DNS at the actual authoritative .com DNS provider using Vercel's exact values. Wait for DNS and HTTPS verification. Do not assume .com is hosted at Hostinger.
3. Keep xyz serving until .com works. Never redirect to a pending domain.
4. Set Vercel Production SITE_URL=https://www.actmodo.com and redeploy. Check canonical, OG/image URLs, robots, sitemap and public links. Invalid waitlist requests can verify validation without writing contacts.
5. Configure Vercel redirects from xyz/www.xyz to canonical .com only after it works. Preserve paths/query strings and avoid loops. If www.com is attached, redirect it consistently.
6. Preserve hello@actmodo.xyz and its Hostinger MX/SPF/DKIM/DMARC. Finish Brevo authentication for the actual sender domain; a website change does not move the mailbox.
7. Only with owner permission submit an owner-controlled address and verify new ACTMODO_SOURCE. Do not bulk rewrite existing contacts or their historical sources.
8. Update social links, email templates if created, search engine properties/sitemap and external public references.

## Authentication (Application Foundation)

Supabase PKCE callback now exists at /auth/callback. It derives its trusted deployment origin from SITE_URL, with an optional explicit APP_AUTH_ORIGIN override (local HTTP is local-only). Update Supabase Auth Site URL and exact redirect allowlists on migration. Closed-access accounts require confirmed email and a private operator-managed approval grant. See docs/supabase-setup.md.

Use publicUrl with the exact callback route chosen when auth is built. Register provider callback/logout URLs separately. Use explicit preview allowlists. Review cookies, CSRF/trusted origins, invitation/reset URLs and wallet auth origin rules. Sessions/cookies do not transfer automatically between xyz and com: plan reauthentication. Remove old provider allowlists only after migration checks pass.

## Rollback

If activation fails, remove only newly added redirects, restore the previous SITE_URL and redeploy. Leave xyz DNS/mail and Brevo contacts intact.

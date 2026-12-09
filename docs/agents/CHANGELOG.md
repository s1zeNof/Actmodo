# Changelog

## 2026-12-09 - Interaction polish

- Smooth logo crossfade, header/navigation/CTA hover and focus colors, mobile dropdown transitions and responsive menu reset.
- Escape closes mobile menu and restores toggle focus. Loading form exposes busy/status feedback, disables controls and recovers from timeout/errors without losing values.
- Document future real route loading/error behavior in docs/interactions.md; no new routes or /app created.
- TypeScript/build and browser checks passed for normal/reduced motion, scroll logo states, Escape/focus/resize and mocked loading/error recovery. No contacts created.

## 2026-12-09 - Domain readiness and provisional branding

- Owner reports successful Vercel deployment, Hostinger xyz DNS and Brevo list/attributes/Production variables configured. IONOS .com review and Brevo sender authentication remain pending.
- Create .env.local only when absent and confirm Git exclusion; never overwrite/read out secrets.
- Centralize SITE_URL with current live www.xyz default, public URL builder and explicit allowed origins. Document .com migration, auth callbacks, contact independence and rollback; no premature redirects.
- Add read-only Brevo readiness command; no production test contacts created.
- Apply reviewed supplied wordmark and derive vector, multi-resolution ICO and Apple icons. Keep raw mockups/account screenshots local. Share image becomes domain-neutral.
- Validation: TypeScript, production build, formatting, 34 unit/contract tests and desktop/mobile browser smoke passed. ICO verified at 16/32/48/64/128/256 and Apple icon at 180px.
- Production read-only pages and invalid email/missing-consent submissions returned expected 200/400 responses; neither submission reaches Brevo contact creation. No test contacts created.
- Local readiness command correctly reported missing credentials; .env.local contains owner-fillable blanks. Actual Brevo persistence remains unverified.

## 2026-12-09 - Production preparation

- Preserve landing visuals; contact changed to hello@actmodo.xyz.
- Add canonical/OG/Twitter SEO, share image, robots, sitemap and preview noindex.
- Replace filesystem waitlist with Brevo server-side integration and explicit errors.
- Add provider contract tests, browser success/error checks, runtime pin and deployment guide.
- Establish shared agent memory.
- Validation passed: TypeScript, production build, formatting, 21 mocked Brevo tests and production browser smoke (desktop/mobile 320/390/768, form success/error, FAQ, tabs, SEO endpoints, social image, no page errors).
- No live Brevo call was made: owner credentials are not configured. Production setup remains pending owner.
- Source pushed to GitHub main and remote SHA verified: e9d2e83c38aeed4c4911a3b7fa0f144e94d1431a. Staged-file audit excluded secrets, local environments, participant exports and build/dependency artifacts.

## 2026-12-09 - Lime logo preference

- Owner requested the lime logo instead of the dark version. Use supplied actmodo-color (1).svg paths without its presentation background; preserve wordmark geometry and all other page styles.
- Updated shared wordmark and social image. Existing lime-backed icons unchanged.

## 2026-12-09 - Scroll-responsive header

- Owner supersedes the all-lime logo choice: restore dark wordmark everywhere, including the share image.
- At the existing scroll threshold the compact header becomes dark with lime wordmark, light navigation, adapted lime CTA, mobile menu and focus colors. Returning to top restores the initial light header/dark logo. Other landing styling is unchanged.
- TypeScript and production build passed. Browser checks passed for desktop/mobile shrink, theme/logo switching and restoration, mobile menu colors and dark footer logo.

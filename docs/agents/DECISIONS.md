# Decisions

- 2026-12-09: Landing visually approved; preserve design and motion. Only requested deployment/contact/SEO changes in this stage.
- Domain actmodo.xyz, contact hello@actmodo.xyz, registrar/DNS Hostinger, hosting Vercel, repository GitHub main.
- No filesystem fallback for waitlist: Brevo owns persistent contacts. Failures remain failures in the UI.
- Credentials server-only; no NEXT_PUBLIC secrets, personal data in Git or application logs.
- Single opt-in via existing checkbox. No email delivery or double-opt-in claims without separate setup.
- Planned modules/pricing remain labeled as concepts; no fabricated customers.
- /app follows deployment, waitlist and social setup. Do not expand deployment work into SaaS development silently.

## Domain readiness update

- Current live URL is www.actmodo.xyz (apex redirects there); default canonical now follows this destination.
- Intended future primary is actmodo.com, but IONOS review is pending. Do not switch SITE_URL or redirect traffic before activation, Vercel HTTPS readiness and owner approval.
- SITE_URL controls web origin independently from hello@actmodo.xyz. Use shared publicUrl for new absolute links/future callbacks; no hardcoded production hostnames in new features.
- No production contacts may be created for tests without explicit permission. Owner reports Brevo infrastructure configured; sender authentication remains pending.
- Use supplied dark wordmark/loop icons provisionally; preserve other landing styles. Do not upload raw mockups, archives or Brevo account screenshots.
- /app remains explicitly out of scope for this task.

# Decisions

- 2026-12-09: Landing visually approved; preserve design and motion. Only requested deployment/contact/SEO changes in this stage.
- Domain actmodo.xyz, contact hello@actmodo.xyz, registrar/DNS Hostinger, hosting Vercel, repository GitHub main.
- No filesystem fallback for waitlist: Brevo owns persistent contacts. Failures remain failures in the UI.
- Credentials server-only; no NEXT_PUBLIC secrets, personal data in Git or application logs.
- Single opt-in via existing checkbox. No email delivery or double-opt-in claims without separate setup.
- Planned modules/pricing remain labeled as concepts; no fabricated customers.
- /app follows deployment, waitlist and social setup. Do not expand deployment work into SaaS development silently.

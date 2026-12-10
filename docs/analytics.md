# GA4 and Google Tag Manager

Owner-supplied container: **GTM-5J853CM3**. Owner-confirmed GA4 stream: **G-9CCP5BRBPP**. IDs are public configuration in `lib/analytics/config.ts`, not API secrets. The application installs one GTM loader, not an additional competing gtag.js loader.

## Status and activation

Analytics code is implemented and tested with inert Google-script responses. Real Google collection has not been activated by the agent. `ANALYTICS_ENABLED` is blank/off by default, and Vercel previews always stay off. The approved landing design is unchanged; when enabled, an additional branded preference notice appears.

The published container resource inspected on December 11 includes the correct destination ID, user-provided-data capability/auto-detection flags and automatic form/history/search/scroll modules. **Those JavaScript flags are not proof that data has actually been collected or sent.** Property/tag settings and outgoing network requests must be checked. No actual personal-data transmission was asserted or tested with real visitor data.

Before setting `ANALYTICS_ENABLED=true` in Vercel Production:

1. Open GA4 Admin > Data streams > the web stream > Google tag > Configure tag settings > **Allow user-provided data capabilities**. Disable user-provided data and automatic detection of email, phone and address. Review the property-level User-provided data collection switch as well; tag and property controls are distinct.
2. Disable automatic form interactions, site search and browser-history page views (and overlapping scroll/outbound tracking) in Enhanced measurement / automatic event detection. This implementation sends selected explicit events and sanitized virtual page locations. Automatic DOM/URL extraction would bypass that event contract or duplicate events.
3. Reuse the existing Google tag for G-9CCP5BRBPP. Set `send_page_view=false`, disable Google signals/advertising personalization and ensure Google tags require analytics consent. Do not add a second GA tag to the website code.
4. The application queues `gtag('event', ...)` commands targeted only at G-9CCP5BRBPP through the existing Google tag. It also pushes `actmodo_*` debug/custom events into the data layer. **Do not add a second GA4 forwarding tag for those custom events**, or they will be counted twice. For additional approved GTM tags, Data Layer Variables can read only the documented allowlisted fields; never map click text, field values, form contents, raw URLs, user IDs or email.
5. Preview with Tag Assistant, then publish the reviewed tag/container settings. Confirm exactly one explicit page view per route and no form values/user-provided-data payload. After that set `ANALYTICS_ENABLED=true` in Vercel **Production** and redeploy. No key or Analytics API secret is required for this browser integration.

`GET /api/analytics` exposes only the current enabled boolean, with no-store/noindex. The static marketing page can therefore keep its build-time rendering while using the runtime feature setting.

## Consent and scope

- Basic consent mode: no GTM script, noscript iframe or Google request is initiated by Actmodo before visitor acceptance. All four consent categories default denied; only `analytics_storage` is granted. Advertising storage/user data/personalization remain denied.
- Choice is stored as `granted`/`denied` in `actmodo:analytics-consent:v1`, separate from waitlist/email consent. Rejecting analytics does not prevent joining the waitlist or participating.
- The preference button reopens choices. Withdrawal immediately stops custom events, updates denied consent, clears known GA cookies and reloads so the tag no longer runs. Google may process the consent transition before reload; validate live behavior in Tag Assistant.
- Google tags are limited to the landing and public campaign pages. `/app`, `/app/admin`, `/auth` and `/api` do not load them. Public-to-private navigation is forced to a new document, and a private route encountered after loading a tag denies consent and reloads. Do not add SPA-only links that bypass this boundary or automatic history tags.
- Public campaign pages use a virtual `/p/[workspace]/[campaign]` page path and generic title/location. Workspace/campaign slugs, UUIDs, query strings and hashes are not sent by the explicit event pipeline. Referrer text is not forwarded. Traffic channel is a fixed classification (x/telegram/instagram/google/newsletter/direct/other), never a raw UTM value or referrer URL.
- Optional fields are cleared between data-layer events to avoid stale parameter carryover. No email, wallet, task response, project context, provider error text, free-form label or form value is passed to `analyticsEvent`.
- GA4 can still use its normal consented browser identifiers/technical metadata; this is not a claim of anonymous collection or legal compliance. The operator must review Google's data settings, tag changes and the site's privacy notice.

## Event catalog

GTM receives `actmodo_` + the event name below for inspection/custom integrations. The code separately queues one GA4 event command with the unprefixed name and an explicit `send_to` destination. No extra GTM GA4 Event forwarding tag is needed.

| GA4 event | Trigger | Additional allowed parameters |
| --- | --- | --- |
| `page_view` | Consented public page/route | `channel` |
| `navigation_click` | Known landing section link | `section` |
| `cta_click` | Waitlist CTA | `section` |
| `contact_click` | Email contact link, without its address | `section` |
| `section_view` | Section first becomes visible | `section` |
| `scroll` | Once at 25/50/75/90% per page | `percent` |
| `faq_open` | FAQ item opens | `section`, numeric `item_index` |
| `audience_select` | Audience tab selection | `section`, numeric `item_index` |
| `form_start` | First email-field focus | `section` |
| `generate_lead` | Waitlist API reports successful persistence | `section` |
| `waitlist_error` | Waitlist request fails, without error text | `section` |
| `campaign_response_submit` | Public response successfully recorded | `section` |

Every event includes the sanitized page descriptors. Mark `generate_lead` as a GA4 key event. Register event-scoped custom dimensions for page_type/section/channel if needed in reports, and a custom metric/dimension for the numeric fields according to the reporting goal. Consent rejection/ad blockers mean Google counts do not represent all users; database response counts remain the operational source of truth.

## Validation

`npm run test:studio` mocks Google scripts and waitlist persistence, never sends real contacts/events, and checks no Google before acceptance, rejection persistence, sanitized data-layer payloads, success events, no private-route script, withdrawal and admin role boundaries. Unit tests cover strict route/event allowlists and safe channel classification. These do not prove GA4 delivery or published container behavior: after activation verify a controlled visit in Tag Assistant/GA4 Realtime/DebugView without using private form values.

References: [Google consent setup](https://developers.google.com/tag-platform/security/guides/consent), [Google tag settings](https://support.google.com/analytics/answer/12131703), [Disabling user-provided data collection](https://support.google.com/analytics/answer/14077171).

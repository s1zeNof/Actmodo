import type { Metadata } from "next";
import { LegalPage } from "../../components/legal-page";
export const metadata: Metadata = {
  title: "Privacy Policy | Actmodo",
  description:
    "How Actmodo handles account, campaign, waitlist and analytics data, and how to exercise your privacy rights.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "Privacy Policy | Actmodo",
    url: "/privacy",
    images: ["/og.png"],
  },
};
export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains how the Actmodo team handles information when you
        visit actmodo.com, join the waitlist, use a workspace or submit a
        campaign response. Contact us at{" "}
        <a href="mailto:hello@actmodo.xyz">hello@actmodo.xyz</a> about this
        policy or your information.
      </p>
      <h2>Accounts and workspace data</h2>
      <p>
        We process your account email, authentication-provider identity, profile
        details, preferences, workspace memberships and records of actions to
        provide access, operate the service and keep workspaces secure. Supabase
        Auth handles sign-in through email, Google or Discord. Supabase Postgres
        stores application records. Supabase Storage stores uploaded avatars,
        workspace logos and campaign banners. Brand images used on public pages
        may be accessible to anyone with their URL.
      </p>
      <p>
        Workspace permissions control access to projects, saved knowledge,
        campaigns and responses. Your account profile is private by default.
        Teammates can see information needed for shared workspace operations.
        Avoid placing sensitive personal information in campaign instructions or
        saved sources.
      </p>
      <h2>Campaign participants</h2>
      <p>
        Submitting a campaign requires agreement to share your response and any
        contact details you choose to provide with the project team. Responses
        can include task outcomes, answers, ratings, blocker notes and feedback.
        Contacts are self-reported and are not verified identities or automatic
        consent to marketing. Authorized workspace members can review responses
        and export them.
      </p>
      <p>
        The project team decides the purpose and content of its campaign and is
        responsible for its use of participant data. Actmodo processes campaign
        records to provide that workflow. For access, correction or erasure of a
        participant response, contact the project team or hello@actmodo.xyz so
        we can help identify the appropriate workspace and verify your request.
      </p>
      <h2>AI drafting</h2>
      <p>
        Before generating a draft, a workspace user must explicitly agree to
        share the selected project's information and selected saved-source
        excerpts with the configured external AI provider. Provider
        configuration may use Google Gemini, OpenRouter or OpenAI. Participant
        responses are excluded from that drafting context. Generation requests
        and usage records support request accounting and troubleshooting. Review
        the context before consenting and avoid including confidential or
        sensitive information.
      </p>
      <h2>Hosting, waitlist and support</h2>
      <p>
        Vercel hosts the website and application and processes technical request
        information needed for delivery, reliability and security. Brevo stores
        waitlist email addresses and the signup attributes collected by the form
        so we can manage Early Access communications. Waitlist registration is
        separate from application authentication. You can request removal by
        email or use an unsubscribe link where provided.
      </p>
      <p>
        Support correspondence may contain your email and information you
        provide to help resolve a request. Service providers may process
        information in other countries depending on their infrastructure and our
        service configuration. Contact us for details relevant to your request.
      </p>
      <h2>Cookies, local storage and optional analytics</h2>
      <p>
        Authentication uses essential session cookies. Local storage supports
        interface preferences, recovery of drafts and campaign progress on your
        device. Optional Google Analytics 4 and Google Tag Manager run on public
        pages only when analytics is enabled and you consent. Google tags are
        excluded from private /app and authentication routes. Analytics measures
        page views and allowed interactions, and may process technical device
        and request information.
      </p>
      <p>
        You can change analytics consent using the site's analytics controls.
        You can also clear browser storage. Clearing storage may sign you out or
        remove saved local progress. Choosing to decline analytics does not
        prevent core service use.
      </p>
      <h2>Purposes, retention and your choices</h2>
      <p>
        We use information to provide the service you request, administer
        accounts and workspaces, protect against abuse and respond to support
        requests. Where applicable law requires a legal basis, these activities
        rely on service performance, legitimate interests in security and
        reliable operation, consent for optional analytics or communications,
        and applicable legal obligations.
      </p>
      <p>
        We retain information as needed for the service, workspace
        collaboration, security and applicable obligations. Closure requests are
        reviewed so shared workspace records and audit history can be handled
        safely. Backups and provider retention can delay removal from all
        copies. We assess retention and erasure requests individually.
      </p>
      <p>
        Depending on applicable law, you may request access, correction,
        erasure, restriction, portability or object to processing. You can
        withdraw consent for optional processing. You may complain to your
        relevant data protection authority. We may need to verify your identity
        and consider other people's rights when responding.
      </p>
      <p>
        Approved account holders can download their account profile, memberships
        and bounded recent activity from Profile → Security &amp; privacy. This
        self-service export covers account records. Contact us for additional
        records, participant data or closure assistance. Sole owners must
        arrange transfer of active workspace ownership or contact support before
        account closure can proceed.
      </p>
      <h2>Policy changes</h2>
      <p>
        We may update this policy as the Early Access service changes. The date
        above identifies the latest version. Contact hello@actmodo.xyz with
        questions about changes affecting your data.
      </p>
    </LegalPage>
  );
}

import type { Metadata } from "next";
import { LegalPage } from "../../components/legal-page";
export const metadata: Metadata = {
  title: "Terms of Service | Actmodo",
  description:
    "Terms for Actmodo Early Access workspaces, AI-assisted campaigns and participant use.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms of Service | Actmodo",
    url: "/terms",
    images: ["/og.png"],
  },
};
export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms describe use of Actmodo, an Early Access workspace for Web3
        teams to create campaigns and review participation. By using the service
        you agree to these terms. For questions or account assistance, contact{" "}
        <a href="mailto:hello@actmodo.xyz">hello@actmodo.xyz</a>.
      </p>
      <h2>Early Access and accounts</h2>
      <p>
        Application access requires an approved account. Keep your sign-in
        credentials secure and use only accounts and workspaces you are
        authorized to access. Features, availability and limits may change
        during Early Access. Interruptions and errors may occur. Keep
        appropriate copies of content your team needs.
      </p>
      <h2>Workspace and campaign responsibility</h2>
      <p>
        You retain rights you hold in content you provide. You authorize Actmodo
        and its service providers to host, process and display that content as
        needed to deliver your chosen workspace and campaign functions.
        Workspace owners manage membership and publication permissions. Publish
        only content you have permission to use and review the public preview
        before sharing a campaign.
      </p>
      <p>
        Project teams are responsible for campaign instructions, external links,
        participant notices and lawful use of collected information. A
        self-reported task outcome or contact is not a verified identity or
        proof of an on-chain action. Only collect information necessary for your
        stated purpose and respect participant consent and data rights.
      </p>
      <h2>Acceptable use</h2>
      <ul>
        <li>
          No phishing, impersonation, seed-phrase or private-key harvesting.
        </li>
        <li>
          No malware, malicious wallet approvals, credential theft, fraud or
          illegal campaigns.
        </li>
        <li>
          No unauthorized access, abusive traffic, attempts to bypass quotas or
          misuse of other users' data.
        </li>
        <li>
          No content that infringes rights, exposes private information without
          authorization or misrepresents rewards and project affiliations.
        </li>
      </ul>
      <p>
        We may restrict access or campaign availability to address abuse,
        security risks or violations. Contact support if you believe a
        restriction is mistaken.
      </p>
      <h2>AI-assisted drafts</h2>
      <p>
        AI generation requires explicit consent to share the selected project
        context with an external provider. AI output can be incomplete or
        inaccurate. You are responsible for reviewing instructions, links,
        claims and suitability before publishing. Provider availability and
        workspace allowances affect generation. Request and quota status shown
        in the product govern available attempts.
      </p>
      <h2>Participant use and external services</h2>
      <p>
        Follow campaign instructions only when you understand them and trust the
        project. Never provide a recovery phrase or private key. External
        project sites, networks and wallets operate under their own terms.
        Actmodo does not guarantee a project's promises, rewards, investments or
        technical safety.
      </p>
      <h2>Plans and future subscriptions</h2>
      <p>
        Current Early Access allowances are workspace-specific. Paid
        subscriptions and payment terms will be presented before any purchase is
        required. If recurring subscriptions are introduced, their renewal,
        cancellation, access-after-cancellation and refund terms will be
        disclosed at checkout. Mandatory consumer rights remain applicable.
      </p>
      <h2>Account closure and shared records</h2>
      <p>
        You can request account closure from Profile ? Security &amp; privacy or
        contact hello@actmodo.xyz for assistance. Requests made by email may
        require confirmation through your account email. Sole owners of active
        workspaces must transfer ownership or contact support first. We review
        requests to handle shared workspace records and retention requirements
        safely.
      </p>
      <h2>Service changes and questions</h2>
      <p>
        We may adjust features or these terms as Actmodo develops. Review this
        page for the current version and contact hello@actmodo.xyz with
        questions about your account, campaign or these terms. These terms do
        not limit rights that applicable law prevents us from limiting.
      </p>
    </LegalPage>
  );
}

import Link from "next/link";
import { adminData, type AdminSection } from "../../../lib/admin/data";
import { AdminControls } from "../../../components/admin/controls";
import { applicationConfig } from "../../../lib/application/config";
import { aiConfiguration } from "../../../lib/ai/http-provider";
import { PageTitle } from "../../../components/application/ui";
import { analyticsConfig, GTM_ID, GA4_ID } from "../../../lib/analytics/config";
import "./admin.css";
const sections = ["users", "workspaces", "campaigns", "audit"] as const;
export default async function Administration({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const section: AdminSection = sections.includes(query.section as AdminSection)
    ? (query.section as AdminSection)
    : "users";
  const rawPage = Number(query.page || 1);
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 10000) : 1;
  const { overview, directory } = await adminData(section, page);
  const app = applicationConfig(),
    ai = aiConfiguration();
  const metrics = [
    ["Accounts", overview.users],
    ["Approved accounts", overview.approved_users],
    ["Workspaces", overview.workspaces],
    ["Projects", overview.projects],
    ["Published campaigns", overview.published_campaigns],
    ["Participant responses", overview.responses],
    ["AI request units", overview.ai_units],
    ["Failed AI attempts", overview.failed_ai_requests],
  ];
  return (
    <main id="app-content" className="a-admin">
      <header className="a-admin-header">
        <Link href="/app">
          <img
            src="/brand/wordmark.svg"
            width={145}
            height={39}
            alt="Actmodo"
          />
        </Link>
        <span>Platform administration</span>
        <Link className="a-button secondary" href="/app">
          Back to workspaces
        </Link>
      </header>
      <PageTitle
        title="Platform overview"
        description="Manage platform access, workspace plans and campaign availability. Every administrative change has an audit record."
      />
      <Link className="a-button secondary" href="/app/admin/waitlist">
        View waitlist
      </Link>
      <div className="a-admin-metrics">
        {metrics.map(([title, count]) => (
          <article className="a-card" key={title}>
            <span>{title}</span>
            <strong>{Number(count).toLocaleString("en-GB")}</strong>
          </article>
        ))}
      </div>
      <section className="a-card">
        <h2>Configuration</h2>
        <dl className="a-admin-integrations">
          <div>
            <dt>Application</dt>
            <dd>
              {app.enabled && app.configured
                ? "Invite-only configured"
                : "Closed / setup required"}
            </dd>
          </div>
          <div>
            <dt>Brevo</dt>
            <dd>
              {process.env.BREVO_API_KEY && process.env.BREVO_WAITLIST_LIST_ID
                ? "Credentials configured; delivery not verified"
                : "Not configured"}
            </dd>
          </div>
          <div>
            <dt>AI provider</dt>
            <dd>
              {ai.enabled
                ? "Configured; workspace allowance still required"
                : "Disabled"}
            </dd>
          </div>
          <div>
            <dt>Google Analytics</dt>
            <dd>
              {GTM_ID} / {GA4_ID} —{" "}
              {analyticsConfig().enabled
                ? "Enabled after visitor consent"
                : "Awaiting tag privacy review / activation"}
            </dd>
          </div>
        </dl>
        <p className="a-form-note">
          Visitor reports are available in Google Analytics. This page shows
          platform activity from Actmodo. Integration settings indicate
          configuration; verify delivery separately.
        </p>
        <a
          className="a-text-link"
          href="https://analytics.google.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Google Analytics reports
        </a>
      </section>
      <nav className="a-admin-tabs" aria-label="Administration sections">
        {sections.map((item) => (
          <Link
            key={item}
            href={`?section=${item}`}
            aria-current={section === item ? "page" : undefined}
          >
            {item === "audit"
              ? "Admin audit"
              : item[0].toUpperCase() + item.slice(1)}
          </Link>
        ))}
      </nav>
      <section className="a-card">
        <div className="a-card-heading">
          <h2>
            {section === "audit"
              ? "Administrative activity"
              : section[0].toUpperCase() + section.slice(1)}
          </h2>
          <span>
            {directory.total} total · page {directory.page}
          </span>
        </div>
        {directory.rows.length ? (
          <div className="a-admin-list">
            {directory.rows.map((row, index) => (
              <article className="a-admin-row" key={String(row.id || index)}>
                {section === "users" && (
                  <>
                    <div>
                      <h3>{String(row.email || "No email")}</h3>
                      <p>
                        {row.confirmed
                          ? "Confirmed account"
                          : "Unconfirmed account"}{" "}
                        ·{" "}
                        {row.approved
                          ? "Early Access approved"
                          : "Access closed"}
                        {row.platform_admin ? " · Platform admin" : ""}
                      </p>
                      <code>{String(row.id)}</code>
                    </div>
                    {!row.platform_admin && (
                      <AdminControls
                        operation="access"
                        targetId={String(row.id)}
                        current={row.approved ? "enable" : "disable"}
                        disabled={!row.confirmed}
                      />
                    )}
                  </>
                )}
                {section === "workspaces" && (
                  <>
                    <div>
                      <h3>{String(row.name)}</h3>
                      <p>
                        {String(row.slug)} · {Number(row.projects)} projects ·{" "}
                        {Number(row.members)} members
                      </p>
                      <code>{String(row.id)}</code>
                    </div>
                    <AdminControls
                      operation="workspace"
                      targetId={String(row.id)}
                      current={String(row.plan_key)}
                      aiEnabled={Boolean(row.ai_enabled)}
                      plans={overview.plans}
                    />
                  </>
                )}
                {section === "campaigns" && (
                  <>
                    <div>
                      <h3>{String(row.title)}</h3>
                      <p>
                        {String(row.workspace_name)} · {String(row.status)} ·
                        revision {Number(row.published_revision)} ·{" "}
                        {Number(row.responses)} responses
                      </p>
                      <code>{String(row.id)}</code>
                    </div>
                    <AdminControls
                      operation="campaign"
                      targetId={String(row.id)}
                      current={String(row.status)}
                    />
                  </>
                )}
                {section === "audit" && (
                  <div>
                    <h3>{String(row.action)}</h3>
                    <p>
                      Actor: {String(row.actor_id)} · Target:{" "}
                      {String(row.target_id || "—")}
                    </p>
                    <p>{JSON.stringify(row.details)}</p>
                    <small>
                      {new Date(String(row.created_at)).toLocaleString(
                        "en-GB",
                        { timeZone: "UTC" },
                      )}{" "}
                      UTC
                    </small>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p>No records in this section.</p>
        )}
        <nav className="a-response-pagination" aria-label="Admin pages">
          {page > 1 && (
            <Link
              className="a-button secondary"
              href={`?section=${section}&page=${page - 1}`}
            >
              Previous
            </Link>
          )}
          {page * 20 < directory.total && (
            <Link
              className="a-button secondary"
              href={`?section=${section}&page=${page + 1}`}
            >
              Next
            </Link>
          )}
        </nav>
      </section>
      <section className="a-card">
        <h2>Limits and boundaries</h2>
        <p>
          Plans define workspace allowances. Global AI activation and platform
          administrator roles are managed separately by the project operator.
          Archiving stops public participation; returning to draft requires the
          workspace team to publish again.
        </p>
      </section>
    </main>
  );
}

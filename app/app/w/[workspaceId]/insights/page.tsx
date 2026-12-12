import Link from "next/link";
import { campaignInsights } from "../../../../../lib/application/audience-data";
import { insightsQuery } from "../../../../../lib/application/audience";
import { PageTitle } from "../../../../../components/application/ui";
import "../audience/audience.css";

function formatDelta(current: number, previous?: number) {
  if (typeof previous !== "number") return null;
  if (previous === 0) {
    return current === 0
      ? "No change vs previous period"
      : `+${current.toLocaleString("en-GB")} vs 0 in previous period`;
  }
  const diff = current - previous;
  const pct = Math.round((diff / previous) * 100);
  const sign = diff > 0 ? "+" : "";
  return `${sign}${pct}% (${sign}${diff.toLocaleString("en-GB")} vs previous period)`;
}

function buildExportHref(
  workspaceId: string,
  section: "campaigns" | "tasks" | "daily",
  query: ReturnType<typeof insightsQuery>,
) {
  const params = new URLSearchParams({ section });
  if (query.from && query.to) {
    params.set("from", query.from);
    params.set("to", query.to);
  } else {
    params.set("days", String(query.days));
  }
  if (query.campaignId) params.set("campaign", query.campaignId);
  return `/app/w/${workspaceId}/insights/export?${params.toString()}`;
}

export default async function Insights({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspaceId } = await params;
  const filters = insightsQuery(await searchParams);
  const { role, data } = await campaignInsights(workspaceId, filters);
  const canExport = role !== "viewer";
  const peak = Math.max(
    1,
    ...(data?.daily || []).flatMap((day) => [
      day.responses,
      day.prev_responses ?? 0,
    ]),
  );
  const hasPrevSeries = Boolean(
    data?.daily.some((day) => typeof day.prev_responses === "number"),
  );
  const trendLabel = data
    ? formatDelta(data.summary.responses, data.summary.prev_responses)
    : null;
  const reviewRate =
    data && data.summary.responses > 0
      ? Math.round((data.summary.reviewed / data.summary.responses) * 100)
      : 0;
  const campaignOptions = data?.campaign_options || data?.campaigns || [];
  const hasActiveFilters = Boolean(
    filters.campaignId || filters.from || filters.to || filters.days !== 30,
  );
  const rangeSummary = data?.range
    ? `${data.range.from_date} to ${data.range.to_date} UTC (${data.range.days}d; compared to ${data.range.prev_from_date} to ${data.range.prev_to_date} UTC)`
    : "Last 30 days (UTC)";

  return (
    <div className="a-audience">
      <PageTitle
        title="Campaign insights"
        description="Track submitted responses, review workload and self-reported task completion."
      />
      <p className="a-audience-notice">
        These are database response metrics, not visitor analytics. No
        conversion rate or verified unique-user count is inferred. All dates and
        range filters are UTC; task results stay separated by published
        revision.
      </p>
      {!data ? (
        <section className="a-card" role="status">
          <h2>Insights are not available yet</h2>
          <p>
            Apply the audience and insights migrations, then reload. If setup is
            complete, check permissions and try again.
          </p>
        </section>
      ) : (
        <>
          <section className="a-card">
            <form
              className="a-audience-filters"
              method="get"
              action={`/app/w/${workspaceId}/insights`}
            >
              <label>
                UTC window
                <select name="days" defaultValue={String(filters.days)}>
                  <option value="7">Last 7 days (UTC)</option>
                  <option value="14">Last 14 days (UTC)</option>
                  <option value="30">Last 30 days (UTC)</option>
                  <option value="90">Last 90 days (UTC)</option>
                </select>
              </label>
              <label>
                Campaign
                <select
                  name="campaign"
                  defaultValue={filters.campaignId || ""}
                >
                  <option value="">All campaigns</option>
                  {campaignOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.status})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Custom from (UTC)
                <input
                  type="date"
                  name="from"
                  defaultValue={filters.from || ""}
                />
              </label>
              <label>
                Custom to (UTC)
                <input type="date" name="to" defaultValue={filters.to || ""} />
              </label>
              <button className="a-button" type="submit">
                Apply filters
              </button>
              {hasActiveFilters && (
                <Link
                  className="a-text-link"
                  href={`/app/w/${workspaceId}/insights`}
                >
                  Reset
                </Link>
              )}
            </form>
            <div className="a-insights-toolbar">
              <span className="a-insights-window">{rangeSummary}</span>
              {data.filtered === false && (
                <span className="a-insights-hint">
                  Apply migration 13 on Supabase to activate date-window and
                  campaign filtering.
                </span>
              )}
              {canExport && (
                <div className="a-insights-exports">
                  <a
                    className="a-button secondary"
                    href={buildExportHref(workspaceId, "campaigns", filters)}
                  >
                    Export campaigns CSV
                  </a>
                  <a
                    className="a-button secondary"
                    href={buildExportHref(workspaceId, "tasks", filters)}
                  >
                    Export tasks CSV
                  </a>
                  <a
                    className="a-button secondary"
                    href={buildExportHref(workspaceId, "daily", filters)}
                  >
                    Export daily CSV
                  </a>
                </div>
              )}
            </div>
          </section>

          <div className="a-audience-metrics">
            <article className="a-card">
              <span>Submitted responses</span>
              <strong>
                {Number(data.summary.responses).toLocaleString("en-GB")}
              </strong>
              {trendLabel && (
                <small className="a-insights-delta">{trendLabel}</small>
              )}
            </article>
            <article className="a-card">
              <span>New responses</span>
              <strong>
                {Number(data.summary.new_responses).toLocaleString("en-GB")}
              </strong>
              <small className="a-insights-delta">Awaiting review</small>
            </article>
            <article className="a-card">
              <span>Reviewed</span>
              <strong>
                {Number(data.summary.reviewed).toLocaleString("en-GB")}
              </strong>
              <small className="a-insights-delta">
                {reviewRate}% of submitted
              </small>
            </article>
            <article className="a-card">
              <span>Need follow-up</span>
              <strong>
                {Number(data.summary.followup).toLocaleString("en-GB")}
              </strong>
              <small className="a-insights-delta">Flagged by team</small>
            </article>
          </div>

          <section className="a-card">
            <h2>
              Responses over{" "}
              {data.range ? `${data.range.days} days (UTC)` : "the last 30 days"}
            </h2>
            <p>
              Highest daily count:{" "}
              {Math.max(0, ...data.daily.map((day) => day.responses))}{" "}
              responses.
              {hasPrevSeries && (
                <>
                  {" "}
                  Previous period total:{" "}
                  {Number(data.summary.prev_responses ?? 0).toLocaleString(
                    "en-GB",
                  )}
                  .
                </>
              )}
            </p>
            {hasPrevSeries && (
              <div className="a-insights-legend" aria-hidden="true">
                <span>
                  <i className="a-legend-swatch current" /> Current period
                </span>
                <span>
                  <i className="a-legend-swatch previous" /> Previous period
                </span>
              </div>
            )}
            <div className="a-insights-chart" aria-hidden="true">
              {data.daily.map((day) => (
                <div className="a-insights-bar-group" key={day.day}>
                  {hasPrevSeries && (
                    <div
                      className="a-insights-bar prev"
                      title={`Previous period (${day.day} offset): ${day.prev_responses ?? 0}`}
                      style={{
                        height: `${day.prev_responses ? Math.max(3, (day.prev_responses / peak) * 100) : 1}%`,
                        opacity: day.prev_responses ? 0.55 : 0.12,
                      }}
                    />
                  )}
                  <div
                    className="a-insights-bar"
                    title={`${day.day} (UTC): ${day.responses}`}
                    style={{
                      height: `${day.responses ? Math.max(3, (day.responses / peak) * 100) : 1}%`,
                      opacity: day.responses ? 1 : 0.2,
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="a-insights-axis" aria-hidden="true">
              <span>{data.daily[0]?.day}</span>
              <span>{data.daily.at(-1)?.day}</span>
            </div>
            <details>
              <summary>View daily counts (UTC)</summary>
              <div className="a-insights-scroll">
                <table className="a-insights-table">
                  <caption>Submitted responses per day (UTC)</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date (UTC)</th>
                      <th scope="col">Current</th>
                      {hasPrevSeries && <th scope="col">Previous period</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {data.daily.map((day) => (
                      <tr key={day.day}>
                        <td>{day.day}</td>
                        <td>{day.responses}</td>
                        {hasPrevSeries && <td>{day.prev_responses ?? 0}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <section className="a-card">
            <h2>Campaign performance</h2>
            <p>
              {data.campaign_count} campaigns in view. Showing up to 100, most
              recent responses first. Counts reflect the selected UTC window.
            </p>
            <div className="a-insights-scroll">
              <table className="a-insights-table">
                <caption>Response and review counts</caption>
                <thead>
                  <tr>
                    {[
                      "Campaign",
                      "Status",
                      "Responses",
                      ...(hasPrevSeries ? ["Prev period"] : []),
                      "New",
                      "Reviewed",
                      "Follow-up",
                      "Reviewed %",
                    ].map((t) => (
                      <th scope="col" key={t}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/app/w/${workspaceId}/campaigns/${c.id}`}>
                          {c.title}
                        </Link>
                      </td>
                      <td>{c.status}</td>
                      <td>{c.responses}</td>
                      {hasPrevSeries && <td>{c.prev_responses ?? 0}</td>}
                      <td>{c.new_responses}</td>
                      <td>{c.reviewed}</td>
                      <td>{c.followup}</td>
                      <td>
                        {c.responses
                          ? Math.round((c.reviewed / c.responses) * 100)
                          : 0}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.campaigns.length && (
              <p>Create and publish a campaign to start collecting results.</p>
            )}
          </section>

          <section className="a-card">
            <h2>Task completion & review breakdown by revision</h2>
            <p>
              Completed means selected by the participant. Denominator:
              submitted responses containing that task snapshot within the
              selected UTC window. This does not measure visitors who left
              without submitting. Showing up to 200 task/revision rows.
            </p>
            <div className="a-insights-scroll">
              <table className="a-insights-table">
                <caption>Self-reported task completion and review status</caption>
                <thead>
                  <tr>
                    {[
                      "Campaign / task",
                      "Revision",
                      "Done",
                      ...(data.filtered ? ["Got stuck", "Skipped"] : []),
                      "Responses",
                      "Rate",
                      ...(data.filtered ? ["New", "Reviewed", "Follow-up"] : []),
                    ].map((t) => (
                      <th scope="col" key={t}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.tasks.map((t) => (
                    <tr
                      key={`${t.campaign_id}:${t.campaign_revision}:${t.task_id}`}
                    >
                      <td>
                        {t.campaign_title}
                        <br />
                        <strong>{t.title}</strong>
                      </td>
                      <td>v{t.campaign_revision}</td>
                      <td>{t.completed}</td>
                      {data.filtered && (
                        <>
                          <td>{t.stuck ?? 0}</td>
                          <td>{t.skipped ?? 0}</td>
                        </>
                      )}
                      <td>{t.submissions}</td>
                      <td>
                        {t.submissions
                          ? Math.round((t.completed / t.submissions) * 100)
                          : 0}
                        %
                      </td>
                      {data.filtered && (
                        <>
                          <td>{t.new_responses ?? 0}</td>
                          <td>{t.reviewed ?? 0}</td>
                          <td>{t.followup ?? 0}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.tasks.length && (
              <p>No task response snapshots in this window yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

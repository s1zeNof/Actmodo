import Link from "next/link";
import { campaignInsights } from "../../../../../lib/application/audience-data";
import { PageTitle } from "../../../../../components/application/ui";
import "../audience/audience.css";
export default async function Insights({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const { data } = await campaignInsights(workspaceId);
  const peak = Math.max(1, ...(data?.daily || []).map((day) => day.responses));
  return (
    <div className="a-audience">
      <PageTitle
        title="Campaign insights"
        description="Track submitted responses, review workload and self-reported task completion."
      />
      <p className="a-audience-notice">
        These are database response metrics, not visitor analytics. No
        conversion rate or verified unique-user count is inferred. All dates are
        UTC; task results stay separated by published revision.
      </p>
      {!data ? (
        <section className="a-card" role="status">
          <h2>Insights are not available yet</h2>
          <p>
            Apply the audience and insights migration, then reload. If setup is
            complete, check permissions and try again.
          </p>
        </section>
      ) : (
        <>
          <div className="a-audience-metrics">
            {[
              ["Submitted responses", data.summary.responses],
              ["New responses", data.summary.new_responses],
              ["Reviewed", data.summary.reviewed],
              ["Need follow-up", data.summary.followup],
            ].map(([title, count]) => (
              <article className="a-card" key={title}>
                <span>{title}</span>
                <strong>{Number(count).toLocaleString("en-GB")}</strong>
              </article>
            ))}
          </div>
          <section className="a-card">
            <h2>Responses over the last 30 days</h2>
            <p>
              Highest daily count:{" "}
              {Math.max(0, ...data.daily.map((day) => day.responses))}{" "}
              responses.
            </p>
            <div className="a-insights-chart" aria-hidden="true">
              {data.daily.map((day) => (
                <div
                  className="a-insights-bar"
                  key={day.day}
                  title={`${day.day}: ${day.responses}`}
                  style={{
                    height: `${day.responses ? Math.max(3, (day.responses / peak) * 100) : 1}%`,
                    opacity: day.responses ? 1 : 0.2,
                  }}
                />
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
                  <caption>Submitted responses per day</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Responses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.daily.map((day) => (
                      <tr key={day.day}>
                        <td>{day.day}</td>
                        <td>{day.responses}</td>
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
              {data.campaign_count} campaigns. Showing up to 100, most recent
              responses first. Counts include historical responses.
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
                      "New",
                      "Reviewed",
                      "Follow-up",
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
                      <td>{c.new_responses}</td>
                      <td>{c.reviewed}</td>
                      <td>{c.followup}</td>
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
            <h2>Task completion by revision</h2>
            <p>
              Completed means selected by the participant. Denominator:
              submitted responses containing that task snapshot. This does not
              measure visitors who left without submitting. Showing up to 200
              task/revision rows.
            </p>
            <div className="a-insights-scroll">
              <table className="a-insights-table">
                <caption>Self-reported task completion</caption>
                <thead>
                  <tr>
                    {[
                      "Campaign / task",
                      "Revision",
                      "Completed",
                      "Responses",
                      "Rate",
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
                      <td>{t.campaign_revision}</td>
                      <td>{t.completed}</td>
                      <td>{t.submissions}</td>
                      <td>
                        {t.submissions
                          ? Math.round((t.completed / t.submissions) * 100)
                          : 0}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.tasks.length && <p>No task response snapshots yet.</p>}
          </section>
        </>
      )}
    </div>
  );
}

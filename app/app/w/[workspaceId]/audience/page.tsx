import Link from "next/link";
import { audienceDirectory } from "../../../../../lib/application/audience-data";
import { audienceQuery } from "../../../../../lib/application/audience";
import { PageTitle } from "../../../../../components/application/ui";
import "./audience.css";
export default async function Audience({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspaceId } = await params;
  const query = audienceQuery(await searchParams);
  const { data } = await audienceDirectory(workspaceId, query);
  const base = `/app/w/${workspaceId}/audience`;
  const pageUrl = (page: number) =>
    `${base}?${new URLSearchParams({ q: query.search, segment: query.segment, tag: query.tag, page: String(page) })}`;
  return (
    <div className="a-audience">
      <PageTitle
        title="Audience"
        description="Understand who responds, organize follow-up and keep your team aligned."
      />
      <p className="a-audience-notice">
        Contact groups use self-reported contact text, not verified identities.
        Matching contacts are grouped within this workspace only; responses
        without a contact stay separate. Only consented responses appear here.
      </p>
      {!data ? (
        <section className="a-card" role="status">
          <h2>Audience is not available yet</h2>
          <p>
            Apply the audience and insights migration, then reload. If setup is
            complete, check workspace permissions and try again.
          </p>
        </section>
      ) : (
        <>
          <div className="a-audience-metrics">
            {[
              ["Contact groups", data.summary.groups],
              ["Consented responses", data.summary.responses],
              ["Repeat groups", data.summary.returning],
              ["Need follow-up", data.summary.followup],
            ].map(([title, count]) => (
              <article className="a-card" key={title}>
                <span>{title}</span>
                <strong>{Number(count).toLocaleString("en-GB")}</strong>
              </article>
            ))}
          </div>
          <form method="get" className="a-card a-audience-filters">
            <label>
              Search name or contact
              <input
                name="q"
                maxLength={80}
                defaultValue={query.search}
                placeholder="Find a contact group"
              />
            </label>
            <div className="a-audience-filter">
              <label htmlFor="audience-segment">Segment</label>
              <select
                id="audience-segment"
                name="segment"
                defaultValue={query.segment}
              >
                <option value="all">All groups</option>
                <option value="new">Has new responses</option>
                <option value="returning">Repeat responses</option>
                <option value="followup">Needs follow-up</option>
              </select>
            </div>
            <div className="a-audience-filter">
              <label htmlFor="audience-tag">Tag</label>
              <select id="audience-tag" name="tag" defaultValue={query.tag}>
                <option value="">All tags</option>
                {data.tags.map((tag) => (
                  <option key={tag}>{tag}</option>
                ))}
              </select>
            </div>
            <button className="a-button">Apply filters</button>
            <Link className="a-button secondary" href={base}>
              Reset
            </Link>
          </form>
          <section className="a-card">
            <h2>{data.total.toLocaleString("en-GB")} matching groups</h2>
            {!data.rows.length && (
              <p>
                No matching contact groups. Publish a campaign and collect
                consented responses, or reset your filters.
              </p>
            )}
            {data.rows.map((row) => (
              <article className="a-audience-row" key={row.contact_key}>
                <div>
                  <Link href={`${base}/${row.contact_key}`}>
                    <strong>
                      {row.participant_name || "Unnamed participant"}
                    </strong>
                  </Link>
                  <p>{row.contact || "No contact supplied"}</p>
                  <div className="a-audience-tags">
                    {row.tags?.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <strong>
                    {row.responses} responses / {row.campaigns} campaigns
                  </strong>
                  <p>
                    {row.new_responses} new / {row.followup} follow-up
                  </p>
                  <small>
                    Last response:{" "}
                    {new Date(row.last_seen)
                      .toISOString()
                      .slice(0, 16)
                      .replace("T", " ")}{" "}
                    UTC
                  </small>
                </div>
              </article>
            ))}
            <nav className="a-response-pagination" aria-label="Audience pages">
              {query.page > 1 && (
                <Link
                  className="a-button secondary"
                  href={pageUrl(query.page - 1)}
                >
                  Previous
                </Link>
              )}
              {query.page * 20 < data.total && (
                <Link
                  className="a-button secondary"
                  href={pageUrl(query.page + 1)}
                >
                  Next
                </Link>
              )}
            </nav>
          </section>
        </>
      )}
    </div>
  );
}

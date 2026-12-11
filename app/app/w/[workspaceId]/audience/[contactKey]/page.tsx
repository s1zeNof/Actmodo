import Link from "next/link";
import { notFound } from "next/navigation";
import { audienceDetail } from "../../../../../../lib/application/audience-data";
import { audienceQuery } from "../../../../../../lib/application/audience";
import { AudienceNote } from "../../../../../../components/application/audience-note";
import { PageTitle } from "../../../../../../components/application/ui";
import "../audience.css";
export default async function Contact({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string; contactKey: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspaceId, contactKey } = await params;
  if (!/^[a-f0-9]{32}$/.test(contactKey)) notFound();
  const { page } = audienceQuery(await searchParams);
  const { data, error, role } = await audienceDetail(
    workspaceId,
    contactKey,
    page,
  );
  if (!data && !error) notFound();
  const base = `/app/w/${workspaceId}`;
  return (
    <div className="a-audience">
      <Link className="a-button secondary" href={`${base}/audience`}>
        Back to audience
      </Link>
      {!data ? (
        <p role="status">
          Audience details are unavailable. Check migration setup and reload.
        </p>
      ) : (
        <>
          <PageTitle
            title={data.profile.participant_name || "Unnamed participant"}
            description={data.profile.contact || "No contact supplied"}
          />
          <p className="a-audience-notice">
            Self-reported contact group, not a verified identity or permission
            to send marketing email. Do not use tags as authentication or reward
            eligibility.
          </p>
          <div className="a-audience-detail">
            <section className="a-card">
              <h2>Response history</h2>
              <p>
                {data.profile.responses} consented responses across{" "}
                {data.profile.campaigns} campaigns.
              </p>
              {data.rows.map((row) => (
                <article className="a-audience-entry" key={row.id}>
                  <Link href={`${base}/campaigns/${row.campaign_id}`}>
                    <strong>{row.campaign_title}</strong>
                  </Link>
                  <p>
                    {row.review_status.replaceAll("_", " ")} / revision{" "}
                    {row.campaign_revision} ?{" "}
                    {new Date(row.created_at)
                      .toISOString()
                      .slice(0, 16)
                      .replace("T", " ")}{" "}
                    UTC
                  </p>
                  <p className="a-audience-feedback">{row.feedback}</p>
                </article>
              ))}
              <nav
                className="a-response-pagination"
                aria-label="Response history pages"
              >
                {page > 1 && (
                  <Link
                    className="a-button secondary"
                    href={`?page=${page - 1}`}
                  >
                    Previous
                  </Link>
                )}
                {page * 20 < data.profile.responses && (
                  <Link
                    className="a-button secondary"
                    href={`?page=${page + 1}`}
                  >
                    Next
                  </Link>
                )}
              </nav>
            </section>
            <section className="a-card">
              <h2>Team notes and tags</h2>
              {role === "viewer" ? (
                <>
                  <p>{data.annotation.note || "No note yet."}</p>
                  <p>{data.annotation.tags.join(", ") || "No tags"}</p>
                  <small>Your viewer role is read-only.</small>
                </>
              ) : (
                <AudienceNote
                  workspaceId={workspaceId}
                  contactKey={contactKey}
                  note={data.annotation.note}
                  tags={data.annotation.tags}
                />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

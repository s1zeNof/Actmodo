import Link from "next/link";
import { requirePlatformAdmin } from "../../../../lib/admin/data";
import { readWaitlist } from "../../../../lib/admin/waitlist-reader";
import "../admin.css";
export const dynamic = "force-dynamic";
export default async function Waitlist({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePlatformAdmin();
  const query = await searchParams;
  const value = Number(query.page || 1);
  const page =
    Number.isSafeInteger(value) && value > 0 ? Math.min(value, 10000) : 1;
  const result = await readWaitlist(page, {
    apiKey: process.env.BREVO_API_KEY,
    listId: process.env.BREVO_WAITLIST_LIST_ID,
    fetch,
  });
  return (
    <main id="app-content" className="a-admin">
      <Link className="a-button secondary" href="/app/admin">
        Back to administration
      </Link>
      <h1>Actmodo Waitlist</h1>
      <p>
        Contacts in the configured Brevo waitlist, newest contact records first.
        Joining this list does not grant application access.
      </p>
      <section className="a-card">
        {result.error ? (
          <p role="alert">{result.error}</p>
        ) : (
          result.data && (
            <>
              <h2>
                {result.data.count.toLocaleString("en-GB")} contacts · page{" "}
                {page}
              </h2>
              {result.data.contacts.length ? (
                result.data.contacts.map((contact) => (
                  <article className="a-admin-row" key={contact.email}>
                    <strong style={{ overflowWrap: "anywhere" }}>
                      {contact.email}
                    </strong>
                    <span>
                      {contact.createdAt &&
                      Number.isFinite(Date.parse(contact.createdAt))
                        ? new Date(contact.createdAt)
                            .toISOString()
                            .replace("T", " ") + " (UTC)"
                        : "Creation date unavailable"}
                    </span>
                  </article>
                ))
              ) : (
                <p>No contacts on this page.</p>
              )}
              <nav
                className="a-response-pagination"
                aria-label="Waitlist pages"
              >
                {page > 1 && (
                  <Link
                    className="a-button secondary"
                    href={`?page=${page - 1}`}
                  >
                    Previous
                  </Link>
                )}
                {page * 20 < result.data.count && (
                  <Link
                    className="a-button secondary"
                    href={`?page=${page + 1}`}
                  >
                    Next
                  </Link>
                )}
              </nav>
            </>
          )
        )}
      </section>
      <p>
        Dates refer to Brevo contact creation; existing contacts added to the
        list later may have an older date. This view does not send emails or
        approve accounts.
      </p>
    </main>
  );
}

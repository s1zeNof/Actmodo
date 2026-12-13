import Link from "next/link";
import { requirePlatformAdmin } from "../../../../lib/admin/data";
import { reviewAccountClosure } from "../../../../lib/admin/privacy-actions";
import "../admin.css";
export const dynamic = "force-dynamic";
export default async function DeletionRequests({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { db } = await requirePlatformAdmin();
  const query = await searchParams;
  const value = Number(query.page || 1);
  const page = Number.isSafeInteger(value)
    ? Math.max(1, Math.min(value, 10000))
    : 1;
  const { data, error } = await db.rpc("admin_account_closures", {
    p_page: page,
  });
  const requests = (data?.rows || []) as {
    id: string;
    user_id: string;
    email: string;
    status: string;
    created_at: string;
  }[];
  return (
    <main className="a-admin" id="app-content">
      <Link href="/app/admin">Back to administration</Link>
      <h1>Account closure requests</h1>
      <p>
        Review pending requests and contact the requester through the support
        process. Recheck workspace ownership, identity and retention before any
        manual removal. Marking reviewed records triage only.
      </p>
      {error ? (
        <p role="status">
          Closure requests are unavailable. Check migration 19.
        </p>
      ) : requests.length ? (
        requests.map((r) => (
          <article className="a-card" key={r.id}>
            <h2>{r.email}</h2>
            <p>
              {r.user_id} · {r.status} · {r.created_at}
            </p>
            {r.status === "pending" && (
              <form action={reviewAccountClosure}>
                <input type="hidden" name="requestId" value={r.id} />
                <label>
                  <input name="confirmed" type="checkbox" required /> I reviewed
                  this request.
                </label>
                <button className="a-button">Mark reviewed</button>
              </form>
            )}
          </article>
        ))
      ) : (
        <p>No active requests on this page.</p>
      )}
      <nav aria-label="Request pages">
        {page > 1 && <Link href={`?page=${page - 1}`}>Previous</Link>}{" "}
        {requests.length === 25 && <Link href={`?page=${page + 1}`}>Next</Link>}
      </nav>
    </main>
  );
}

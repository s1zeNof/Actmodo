import Link from "next/link";
import { requireUser } from "../../../lib/application/data";
import { ActionForm } from "../../../components/application/forms";
import { acceptInvitation } from "../../../lib/application/actions";
import { PageTitle, EmptyState } from "../../../components/application/ui";
export default async function Invitations() {
  const { db, user } = await requireUser();
  const { data, error } = await db
    .from("workspace_invitations")
    .select("id,email,role,expires_at")
    .eq("email", user.email!.toLowerCase())
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString());
  if (error) throw new Error("Invitations could not be loaded.");
  return (
    <main className="a-workspace-chooser" id="app-content">
      <Link href="/app" className="a-text-link">
        Back to workspaces
      </Link>
      <PageTitle
        title="Your next team is waiting."
        description="Only invitations sent to your confirmed account email appear here."
      />
      {data?.length ? (
        data.map((i) => (
          <section className="a-card" key={i.id}>
            <h2>Workspace invitation</h2>
            <p>
              Role: {i.role} · Expires{" "}
              {new Date(i.expires_at).toLocaleDateString("en-GB")}
            </p>
            <ActionForm action={acceptInvitation} label="Accept invitation">
              <input type="hidden" name="invitationId" value={i.id} />
            </ActionForm>
          </section>
        ))
      ) : (
        <EmptyState
          title="No pending invitations"
          text="Ask your workspace owner to invite your confirmed account email."
        />
      )}
    </main>
  );
}

import { workspaceData } from "../../../../../lib/application/data";
import { inviteMember } from "../../../../../lib/application/actions";
import { PageTitle } from "../../../../../components/application/ui";
import { ActionForm } from "../../../../../components/application/forms";
export default async function Team({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  const admin = ["owner", "admin"].includes(data.role);
  const invitations = admin
    ? await data.db
        .from("workspace_invitations")
        .select("id,email,role,status,expires_at")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false })
    : null;
  if (invitations?.error) throw new Error("Invitations could not be loaded.");
  return (
    <>
      <PageTitle
        eyebrow="Activate"
        title="Good things happen together."
        description={`${data.members.length} of ${data.plan.member_limit} seats used. Pending invitations reserve a seat.`}
      />
      <div className="a-two-column">
        <section className="a-card">
          <h2>Workspace members</h2>
          <div className="a-member-list">
            {data.members.map((m) => (
              <div key={m.user_id}>
                <span className="a-user-avatar">
                  {m.user_id === data.user.id ? data.displayName[0] : "M"}
                </span>
                <span>
                  <strong>
                    {m.user_id === data.user.id
                      ? `${data.displayName} (you)`
                      : `Member ${m.user_id.slice(0, 8)}`}
                  </strong>
                  <small>Account ID: {m.user_id}</small>
                </span>
                <span className="a-small-badge">{m.role}</span>
              </div>
            ))}
          </div>
          {admin && (
            <>
              <h3>Invitation history</h3>
              {invitations?.data?.length ? (
                invitations.data.map((i) => (
                  <div className="a-invitation-row" key={i.id}>
                    <strong>{i.email}</strong>
                    <span>{i.role}</span>
                    <small>
                      {i.status === "pending" &&
                      new Date(i.expires_at) < new Date()
                        ? "expired"
                        : i.status}
                    </small>
                  </div>
                ))
              ) : (
                <p>No invitations yet.</p>
              )}
            </>
          )}
        </section>
        <section className="a-card">
          <h2>Invite a teammate</h2>
          {admin ? (
            <ActionForm action={inviteMember} label="Save invitation">
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <label>
                Account email
                <input name="email" type="email" required maxLength={254} />
              </label>
              <label>
                Role
                <select name="role">
                  <option value="member">
                    Member — create projects and context
                  </option>
                  <option value="viewer">Viewer — read only</option>
                  <option value="admin">
                    Admin — manage workspace and invites
                  </option>
                </select>
              </label>
              <p className="a-form-note">
                No email is sent in this release. The teammate must already have
                an approved Early Access account and can accept at
                /app/invitations. Invitations expire after 7 days.
              </p>
            </ActionForm>
          ) : (
            <p>Only workspace owners and admins can invite teammates.</p>
          )}
        </section>
      </div>
    </>
  );
}

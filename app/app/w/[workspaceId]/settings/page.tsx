import { workspaceData } from "../../../../../lib/application/data";
import { renameWorkspace } from "../../../../../lib/application/actions";
import { PageTitle } from "../../../../../components/application/ui";
import { ActionForm } from "../../../../../components/application/forms";
export default async function Settings({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  return (
    <>
      <PageTitle
        title="A workspace that fits your team."
        description="Manage workspace identity and see your current Early Access limits."
      />
      <div className="a-two-column">
        <section className="a-card">
          <h2>Workspace details</h2>
          {["owner", "admin"].includes(data.role) ? (
            <ActionForm action={renameWorkspace}>
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <label>
                Workspace name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  defaultValue={data.workspace.name}
                />
              </label>
            </ActionForm>
          ) : (
            <p>Your role cannot change workspace settings.</p>
          )}
          <p>
            Workspace handle: <strong>{data.workspace.slug}</strong>
          </p>
          <p>
            Your role: <strong>{data.role}</strong>
          </p>
        </section>
        <section className="a-card">
          <span className="a-small-badge">Early Access</span>
          <h2>Build the foundation first.</h2>
          <dl className="a-plan-details">
            <div>
              <dt>Projects</dt>
              <dd>
                {data.projects.length} / {data.plan.project_limit}
              </dd>
            </div>
            <div>
              <dt>Members</dt>
              <dd>
                {data.members.length} / {data.plan.member_limit}
              </dd>
            </div>
            <div>
              <dt>Knowledge sources</dt>
              <dd>{data.sources.length} / 50</dd>
            </div>
            <div>
              <dt>AI request allowance</dt>
              <dd>{data.plan.ai_request_limit} — disabled</dd>
            </div>
          </dl>
          <p>
            No billing integration or paid AI provider is connected. Limits are
            enforced in the database.
          </p>
        </section>
      </div>
    </>
  );
}

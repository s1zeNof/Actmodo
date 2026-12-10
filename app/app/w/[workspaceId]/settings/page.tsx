import { aiConfiguration } from "../../../../../lib/ai/http-provider";
import { WorkspaceLogoForm } from "../../../../../components/application/workspace-logo";
import { workspaceData } from "../../../../../lib/application/data";
import { renameWorkspace } from "../../../../../lib/application/actions";
import { PageTitle } from "../../../../../components/application/ui";
import { ActionForm } from "../../../../../components/application/forms";
export default async function Settings({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ logo?: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  const query = await searchParams;
  const aiEnabled =
    aiConfiguration().enabled &&
    data.plan.ai_request_limit > 0 &&
    data.features.some(
      (feature) => feature.feature_key === "ai_campaigns" && feature.enabled,
    );
  return (
    <>
      <PageTitle
        title="A workspace that fits your team."
        description="Manage workspace identity and see your current Early Access limits."
      />
      <div className="a-two-column">
        <section className="a-card">
          <h2>Workspace details</h2>
          {query.logo === "retry" && (
            <p role="status">
              Your workspace was created. The logo could not be saved; upload it
              again below.
            </p>
          )}
          {["owner", "admin"].includes(data.role) && (
            <WorkspaceLogoForm
              workspaceId={workspaceId}
              currentUrl={data.workspace.logo_url}
            />
          )}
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
              <dd>
                {data.plan.ai_request_limit} —{" "}
                {aiEnabled ? "enabled" : "disabled"}
              </dd>
            </div>
          </dl>
          <p>
            {aiEnabled
              ? "AI generation uses the approved request allowance. No billing integration is connected."
              : "AI generation is disabled. No provider requests are sent."}{" "}
            Limits are enforced in the database.
          </p>
        </section>
      </div>
    </>
  );
}

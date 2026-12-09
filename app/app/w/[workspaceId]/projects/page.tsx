import Link from "next/link";
import { workspaceData } from "../../../../../lib/application/data";
import { createProject } from "../../../../../lib/application/actions";
import { ActionForm } from "../../../../../components/application/forms";
import {
  PageTitle,
  EmptyState,
} from "../../../../../components/application/ui";
export default async function Projects({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  return (
    <>
      <PageTitle
        eyebrow="Activate"
        title="Make space for what you’re building."
        description={`${data.projects.length} of ${data.plan.project_limit} project spaces used. Each project keeps its own context together.`}
      />
      <div className="a-two-column">
        <section className="a-card">
          <div className="a-card-heading">
            <h2>Your projects</h2>
          </div>
          {data.projects.length ? (
            <div className="a-project-list">
              {data.projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/app/w/${workspaceId}/projects/${p.id}`}
                >
                  <span className="a-project-avatar">{p.name[0]}</span>
                  <div>
                    <strong>{p.name}</strong>
                    <p>
                      {p.description || "Add context to take your next step."}
                    </p>
                  </div>
                  <span>Open</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your first project starts here"
              text="Create a project for your product, protocol or community."
            />
          )}
        </section>
        <section className="a-card" id="new-project">
          <h2>Create a project</h2>
          {data.role !== "viewer" ? (
            <ActionForm action={createProject} label="Create project">
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <label>
                Project name
                <input name="name" minLength={2} maxLength={80} required />
              </label>
              <label>
                Project handle
                <input
                  name="slug"
                  required
                  pattern="[a-z0-9][a-z0-9-]{1,47}"
                  placeholder="my-project"
                />
              </label>
              <label>
                Short description
                <textarea name="description" maxLength={2000} rows={3} />
              </label>
            </ActionForm>
          ) : (
            <p>
              Your viewer role can read projects. Ask an admin to create one.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

import { ActionForm } from "./forms";
import { addKnowledge } from "../../lib/application/actions";
import { EmptyState } from "./ui";
import type { Project, Source } from "../../lib/application/data";
export function Knowledge({
  workspaceId,
  projects,
  sources,
  canEdit,
  projectId,
}: {
  workspaceId: string;
  projects: Project[];
  sources: Source[];
  canEdit: boolean;
  projectId?: string;
}) {
  return (
    <div className="a-two-column">
      <section className="a-card">
        <div className="a-card-heading">
          <div>
            <h2>Saved project context</h2>
            <p>
              Notes and source URLs. No crawling, embeddings or AI indexing runs
              yet.
            </p>
          </div>
        </div>
        {sources.length ? (
          <div className="a-source-list">
            {sources.map((s) => (
              <details key={s.id}>
                <summary>
                  <span>
                    <strong>{s.title}</strong>
                    <small>
                      {projects.find((p) => p.id === s.project_id)?.name} ·{" "}
                      {s.kind}
                    </small>
                  </span>
                  <span>View</span>
                </summary>
                <p className="a-source-content">{s.content}</p>
              </details>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Give your project some context"
            text="Save a note or a link to documentation. It will stay private to your workspace."
          />
        )}
      </section>
      <section className="a-card">
        <h2>Add project context</h2>
        {canEdit && projects.length ? (
          <ActionForm action={addKnowledge} label="Save context">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            {projectId ? (
              <input type="hidden" name="projectId" value={projectId} />
            ) : (
              <label>
                Project
                <select name="projectId" required>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Title
              <input name="title" required minLength={2} maxLength={120} />
            </label>
            <label>
              Source type
              <select name="kind">
                <option value="note">Project note</option>
                <option value="url">Documentation URL</option>
              </select>
            </label>
            <label>
              Note or URL
              <textarea
                name="content"
                required
                maxLength={30000}
                rows={6}
                placeholder="Explain your product, audience, or onboarding. Or save a documentation URL."
              />
            </label>
            <p className="a-form-note">
              Up to 50 sources per workspace. URLs are stored as references, not
              fetched.
            </p>
          </ActionForm>
        ) : (
          <p>
            {canEdit
              ? "Create a project before adding context."
              : "Your viewer role is read-only."}
          </p>
        )}
      </section>
    </div>
  );
}

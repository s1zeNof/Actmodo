"use client";
import { useEffect, useState } from "react";
import type { Project } from "../../lib/application/data";
import { generateCampaignDraft } from "../../lib/application/ai-actions";
import { ActionForm } from "./forms";
export function AiCampaignForm({
  workspaceId,
  projects,
  enabled,
  provider,
  disabledReason,
}: {
  workspaceId: string;
  projects: Project[];
  enabled: boolean;
  provider: string;
  disabledReason?: "provider" | "plan" | "workspace";
}) {
  const [requestId, setRequestId] = useState("");
  const [values, setValues] = useState({
    projectId: projects[0]?.id || "",
    title: "",
    slug: "",
    goal: "",
    consent: false,
  });
  useEffect(() => {
    setRequestId(crypto.randomUUID());
  }, []);
  if (!enabled)
    return (
      <section className="a-ai-draft-notice">
        <h3>AI campaign draft</h3>
        {disabledReason === "provider" ? (
          <p>
            The AI provider is not configured or global AI approval is off.
            Check the server environment variables and restart the local server.
          </p>
        ) : disabledReason === "plan" ? (
          <p>
            This workspace plan has no AI request units. In Platform
            administration, assign a plan with an AI allowance above zero.
          </p>
        ) : (
          <p>
            AI is configured, but the feature is off for this workspace. In
            Platform administration, enable its Workspace AI feature. You also
            need a plan with an AI allowance above zero.
          </p>
        )}
        <p>
          You can still create and publish a campaign using the scenarios above.
        </p>
      </section>
    );
  return (
    <section className="a-ai-draft-notice">
      <h3>Draft with {provider}</h3>
      <p>
        Use your saved project context to generate editable campaign steps.
        Review the result before publishing.
      </p>
      <ActionForm
        key={requestId}
        action={generateCampaignDraft}
        label="Generate AI draft"
        pendingLabel="Generating draft…"
        submitDisabled={!requestId || !values.consent}
        secondaryAction={
          <button
            type="button"
            className="a-button secondary"
            onClick={() => {
              setRequestId(crypto.randomUUID());
              setValues({ ...values, consent: false });
            }}
          >
            New AI attempt
          </button>
        }
      >
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <input type="hidden" name="requestId" value={requestId} />
        <label>
          Project for AI draft
          <select
            name="projectId"
            aria-label="Project for AI draft"
            value={values.projectId}
            onChange={(e) =>
              setValues({ ...values, projectId: e.target.value })
            }
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          AI campaign title
          <input
            name="title"
            maxLength={120}
            value={values.title}
            onChange={(e) =>
              setValues({
                ...values,
                title: e.target.value,
                slug: e.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                  .slice(0, 48),
              })
            }
          />
        </label>
        <label>
          AI campaign handle
          <input
            name="slug"
            maxLength={48}
            value={values.slug}
            onChange={(e) => setValues({ ...values, slug: e.target.value })}
          />
        </label>
        <label>
          What should participants achieve?
          <textarea
            name="goal"
            maxLength={500}
            rows={3}
            value={values.goal}
            onChange={(e) => setValues({ ...values, goal: e.target.value })}
          />
        </label>
        <label className="a-task-required">
          <input
            type="checkbox"
            name="consent"
            checked={values.consent}
            onChange={(e) =>
              setValues({ ...values, consent: e.target.checked })
            }
          />
          I agree to send this project's name, description and excerpts from up
          to five saved sources to {provider}. Participant responses are not
          included.
        </label>
        <p className="a-form-note">
          One attempt uses one approved request unit, including failures.
          Requests are not retried automatically. Start a new attempt only when
          you intend another provider request.
        </p>
      </ActionForm>
    </section>
  );
}

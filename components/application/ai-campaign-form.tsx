"use client";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Project } from "../../lib/application/data";
import { generateCampaignDraft } from "../../lib/application/ai-actions";
import { ActionForm } from "./forms";

export function AiCampaignForm({
  workspaceId,
  projects,
  enabled,
  disabledReason,
}: {
  workspaceId: string;
  projects: Project[];
  enabled: boolean;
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
      <section
        className="a-campaign-builder"
        aria-labelledby="campaign-builder-heading"
      >
        <div className="a-campaign-builder-inner">
          <CampaignBuilderHeading />
          <div className="a-builder-status" role="status">
            {disabledReason === "provider" ? (
              <p>
                Draft generation is unavailable. Check the server configuration
                and approval settings.
              </p>
            ) : disabledReason === "plan" ? (
              <p>
                This workspace plan has no draft-generation units. Assign a plan
                with an allowance in Platform administration.
              </p>
            ) : (
              <p>
                Draft generation is not enabled for this workspace. Enable it
                and assign a plan with an allowance in Platform administration.
              </p>
            )}
            <p>
              You can still create a campaign from one of the scenarios above.
            </p>
          </div>
        </div>
      </section>
    );

  return (
    <section
      className="a-campaign-builder"
      aria-labelledby="campaign-builder-heading"
    >
      <div className="a-campaign-builder-inner">
        <CampaignBuilderHeading />
        <ActionForm
          key={requestId}
          action={generateCampaignDraft}
          label="Generate draft"
          pendingLabel="Generating draft…"
          className="a-campaign-builder-form"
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
              New attempt
            </button>
          }
        >
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="requestId" value={requestId} />
          <label>
            Project context
            <select
              name="projectId"
              aria-label="Project context"
              value={values.projectId}
              onChange={(event) =>
                setValues({ ...values, projectId: event.target.value })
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
            Campaign title
            <input
              name="title"
              maxLength={120}
              value={values.title}
              onChange={(event) =>
                setValues({
                  ...values,
                  title: event.target.value,
                  slug: event.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                    .slice(0, 48),
                })
              }
            />
          </label>
          <label>
            Campaign handle
            <input
              name="slug"
              maxLength={48}
              value={values.slug}
              onChange={(event) =>
                setValues({ ...values, slug: event.target.value })
              }
            />
          </label>
          <label>
            Campaign goal
            <textarea
              name="goal"
              id="campaign-goal"
              aria-describedby="campaign-goal-count"
              maxLength={500}
              rows={3}
              placeholder="e.g. Help new users complete onboarding and share feedback."
              value={values.goal}
              onChange={(event) =>
                setValues({ ...values, goal: event.target.value })
              }
            />
          </label>
          <p id="campaign-goal-count" className="a-builder-character-count">
            {values.goal.length} / 500 characters
          </p>
          <label className="a-task-required a-builder-consent">
            <input
              type="checkbox"
              name="consent"
              checked={values.consent}
              onChange={(event) =>
                setValues({ ...values, consent: event.target.checked })
              }
            />
            I agree to send the selected project’s name and description, plus
            excerpts from up to five saved sources, to an external AI provider
            to generate this draft. Participant responses are not included.
          </label>
          <p className="a-form-note a-builder-usage-note">
            Each draft uses one workspace unit, including failed attempts.
            Requests are not retried automatically.
          </p>
        </ActionForm>
      </div>
    </section>
  );
}

function CampaignBuilderHeading() {
  return (
    <header className="a-campaign-builder-heading">
      <span className="a-campaign-builder-icon" aria-hidden="true">
        <Sparkles size={19} strokeWidth={1.8} />
      </span>
      <div>
        <h3 id="campaign-builder-heading">Campaign Builder</h3>
        <p>
          Turn your project context into a structured campaign draft. Review,
          refine, and publish when ready.
        </p>
      </div>
    </header>
  );
}

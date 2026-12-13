"use client";
import { useActionState, startTransition, useState, useEffect } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import type { PublishedCampaign } from "../../lib/application/data";
import {
  DEFAULT_CAMPAIGN_THEME,
  type CampaignTheme,
} from "../../lib/application/campaign-theme";
import type { TaskOutcome } from "../../lib/application/validation";
import { CampaignSteps, CampaignThankYou } from "./campaign-presentation";
import { submitCampaignEntry } from "../../lib/application/actions";
import { analyticsEvent } from "../../lib/analytics/client";

export function PublicCampaignForm({
  data,
  theme = DEFAULT_CAMPAIGN_THEME,
}: {
  data: PublishedCampaign;
  theme?: CampaignTheme;
}) {
  const [outcomes, setOutcomes] = useState<Record<string, TaskOutcome>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [state, dispatch, pending] = useActionState(submitCampaignEntry, {});
  const [requestId, setRequestId] = useState("");
  useEffect(() => {
    if (state.success)
      analyticsEvent("campaign_response_submit", { section: "campaign" });
  }, [state.success]);
  useEffect(() => {
    setRequestId(crypto.randomUUID());
  }, []);

  const selectOutcome = (taskId: string, next: TaskOutcome) => {
    setOutcomes((prev) => {
      if (prev[taskId] === next) {
        const copy = { ...prev };
        delete copy[taskId];
        return copy;
      }
      return { ...prev, [taskId]: next };
    });
  };

  const updateNote = (taskId: string, value: string) => {
    setNotes((prev) => ({ ...prev, [taskId]: value }));
  };

  if (state.success) {
    return (
      <CampaignThankYou theme={theme} fallbackMessage={state.success} />
    );
  }

  if (data.intake && data.intake.state !== "open") {
    const message = {
      paused: "The team has paused new responses. Please check back later.",
      ended: "This campaign has ended. New responses are closed.",
      full: "This campaign has reached its response limit.",
    }[data.intake.state];
    return (
      <section className="p-feedback-card" role="status">
        <h2>Responses are closed</h2>
        <p>{message}</p>
        <CampaignSteps tasks={data.tasks} outcomes={{}} preview />
      </section>
    );
  }

  const nonStuckTasks = data.tasks.filter((t) => outcomes[t.id] !== "stuck");

  return (
    <form
      noValidate
      className="p-form"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => dispatch(formData));
      }}
    >
      <input type="hidden" name="workspaceSlug" value={data.workspace_slug} />
      <input type="hidden" name="campaignSlug" value={data.campaign.slug} />
      <input type="hidden" name="revision" value={data.campaign.revision} />
      <input type="hidden" name="requestId" value={requestId} />
      <div className="p-honeypot" aria-hidden="true">
        <label>
          Leave this field empty
          <input name="website" autoComplete="off" tabIndex={-1} />
        </label>
      </div>
      <fieldset disabled={pending}>
        {data.intake?.ends_at && (
          <p className="p-muted">
            Responses close at{" "}
            {new Date(data.intake.ends_at).toISOString().replace("T", " ")}{" "}
            (UTC). Availability is checked again when you submit.
          </p>
        )}
        <CampaignSteps
          tasks={data.tasks}
          outcomes={outcomes}
          notes={notes}
          onSelectOutcome={selectOutcome}
          onNoteChange={updateNote}
        />

        {nonStuckTasks.length > 0 && (
          <details className="p-task-notes">
            <summary>Add extra task notes or evidence (optional)</summary>
            <p className="p-muted">
              Share observations, links or test transaction hashes for the team
              to review. Never include passwords, private keys or seed phrases.
            </p>
            {nonStuckTasks.map((task) => (
              <label key={task.id}>
                Notes for: {task.title}
                <textarea
                  name={`taskResponse:${task.id}`}
                  value={notes[task.id] || ""}
                  onChange={(e) => updateNote(task.id, e.target.value)}
                  maxLength={2000}
                  rows={3}
                />
              </label>
            ))}
          </details>
        )}

        <div className="p-feedback-card">
          <h2>Share your feedback</h2>
          <div className="p-field-row">
            <label>
              Name or handle (optional)
              <input
                name="participantName"
                maxLength={80}
                placeholder="Alex / @alex"
              />
            </label>
            <label>
              Contact or wallet (optional)
              <input
                name="participantContact"
                maxLength={160}
                placeholder="Email, Discord, or 0x..."
              />
            </label>
          </div>
          <label>
            What worked, what felt unclear, or what should change?
            <textarea
              name="feedback"
              required
              minLength={2}
              maxLength={2000}
              rows={4}
              placeholder="Share concrete observations from trying the steps above..."
            />
          </label>
          <label className="p-consent">
            <input type="checkbox" name="consent" required />
            <span>
              I agree to share this response and any contact details I provide
              with the campaign team for participation review. Contact details
              are optional.
            </span>
          </label>
          <button className="p-button" type="submit" disabled={!requestId}>
            {pending ? <LoaderCircle className="p-spin" size={16} /> : null}
            {pending ? "Submitting…" : "Submit participation & feedback"}
            {!pending && <ArrowRight size={16} />}
          </button>
          {state.error && (
            <p className="p-error" role="status">
              {state.error}
            </p>
          )}
        </div>
      </fieldset>
    </form>
  );
}

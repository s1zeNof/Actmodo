"use client";
import { useActionState, startTransition, useState } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import type { PublishedCampaign } from "../../lib/application/data";
import { CampaignSteps } from "./campaign-presentation";
import { submitCampaignEntry } from "../../lib/application/actions";

export function PublicCampaignForm({ data }: { data: PublishedCampaign }) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [state, dispatch, pending] = useActionState(submitCampaignEntry, {});

  const toggle = (taskId: string) => {
    setCompleted((prev) =>
      prev.includes(taskId)
        ? prev.filter((id) => id !== taskId)
        : [...prev, taskId],
    );
  };

  if (state.success) {
    return (
      <div className="p-success-card" role="status">
        <CheckCircle2 size={28} />
        <h2>Thank you for participating</h2>
        <p>{state.success}</p>
      </div>
    );
  }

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
      <fieldset disabled={pending}>
        <CampaignSteps
          tasks={data.tasks}
          completed={completed}
          onToggle={toggle}
        />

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
              placeholder="Share concrete observations from completing the steps above..."
            />
          </label>
          <button className="p-button" type="submit">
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

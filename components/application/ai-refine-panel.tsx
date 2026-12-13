"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import type { CampaignDraft } from "../../lib/ai/provider";
import {
  refineCampaignDraft,
  type RefineActionState,
} from "../../lib/application/ai-actions";

const QUICK_PROMPTS = [
  "Make step instructions shorter and clearer",
  "Add 2 quiz questions to verify key concepts",
  "Add a Proof of Action step and a Bug Report step",
  "Make the summary more engaging for Web3 testers",
];

export function AiRefinePanel({
  workspaceId,
  campaignId,
  title,
  goal,
  summary,
  tasksJson,
  aiEnabled,
  aiDisabledReason,
  canUndo,
  onApplyDraft,
  onUndo,
}: {
  workspaceId: string;
  campaignId: string;
  title: string;
  goal: string;
  summary: string;
  tasksJson: string;
  aiEnabled: boolean;
  aiDisabledReason?: "provider" | "plan" | "workspace";
  canUndo: boolean;
  onApplyDraft: (draft: CampaignDraft) => void;
  onUndo: () => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [consent, setConsent] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [state, dispatch, pending] = useActionState<RefineActionState, FormData>(
    refineCampaignDraft,
    {},
  );
  const appliedRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    setRequestId(crypto.randomUUID());
  }, []);

  useEffect(() => {
    if (
      state.draft &&
      state.requestId &&
      state.requestId !== appliedRef.current
    ) {
      appliedRef.current = state.requestId;
      onApplyDraft(state.draft);
      setRequestId(crypto.randomUUID());
      setInstruction("");
    }
  }, [state.draft, state.requestId, onApplyDraft]);

  return (
    <details className="a-refine-panel">
      <summary className="a-refine-summary">
        <span className="a-refine-title">
          <Sparkles size={15} /> Refine this draft with AI
        </span>
        <span className="a-small-badge">Draft only · 1 AI unit</span>
      </summary>
      <div className="a-refine-body">
        {!aiEnabled ? (
          <p className="a-form-note">
            {aiDisabledReason === "provider"
              ? "AI refinement is not configured in this environment yet."
              : aiDisabledReason === "plan"
                ? "This workspace plan has no AI units remaining."
                : "Enable the workspace AI feature in Platform admin to use Refine with AI."}
          </p>
        ) : (
          <form
            action={dispatch}
            aria-busy={pending}
            className="a-refine-form"
          >
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <input type="hidden" name="campaignId" value={campaignId} />
            <input type="hidden" name="requestId" value={requestId} />
            <input type="hidden" name="title" value={title} />
            <input type="hidden" name="goal" value={goal} />
            <input type="hidden" name="summary" value={summary} />
            <input type="hidden" name="tasks" value={tasksJson} />

            <div className="a-refine-chips" aria-label="Quick refinement ideas">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="a-refine-chip"
                  onClick={() => setInstruction(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>

            <label>
              What should AI improve? ({instruction.length}/1000)
              <textarea
                name="instruction"
                rows={2}
                minLength={5}
                maxLength={1000}
                required
                placeholder="e.g. Shorten instructions, add a rating step at the end, and switch tone to concise product testing"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
              />
            </label>

            <label className="a-refine-consent">
              <input
                type="checkbox"
                name="consent"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              <span>
                I agree to send this campaign draft, project context, and up to
                5 saved knowledge sources to the configured AI provider.
                Participant responses are never sent.
              </span>
            </label>

            <p className="a-form-note">
              Uses 1 workspace AI unit on success (automatically refunded if the
              AI provider fails). Updates only your editor draft — never changes
              the live public page until you save and publish.
            </p>

            {state.error && (
              <p className="a-message error" role="status">
                {state.error}
              </p>
            )}
            {state.success && (
              <p className="a-message success" role="status">
                {state.success}
              </p>
            )}

            <div className="a-refine-actions">
              <button
                type="submit"
                className="a-button"
                disabled={pending || !consent || instruction.trim().length < 5}
              >
                {pending ? (
                  <>
                    <LoaderCircle size={14} className="a-spin" /> Refining…
                  </>
                ) : (
                  <>
                    <Sparkles size={14} /> Refine draft
                  </>
                )}
              </button>
              <button
                type="button"
                className="a-button secondary"
                disabled={pending}
                onClick={() => setRequestId(crypto.randomUUID())}
              >
                New attempt
              </button>
              {canUndo && (
                <button
                  type="button"
                  className="a-button secondary"
                  onClick={onUndo}
                >
                  <RotateCcw size={14} /> Undo AI refine
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </details>
  );
}

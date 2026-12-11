"use client";
import { useEffect, useState } from "react";
import { ActionForm } from "./forms";
import {
  duplicateCampaign,
  updateCampaignIntake,
} from "../../lib/application/campaign-operation-actions";
import {
  campaignIntakeState,
  savedReadiness,
  utcInput,
} from "../../lib/application/campaign-operations";
import type { Campaign, CampaignTask } from "../../lib/application/data";
import "./campaign-operations.css";
export function CampaignOperations({
  workspaceId,
  campaign,
  tasks,
  responses,
  canEdit,
  now,
}: {
  workspaceId: string;
  campaign: Campaign;
  tasks: CampaignTask[];
  responses: number;
  canEdit: boolean;
  now: number;
}) {
  const [requestId, setRequestId] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [copyConfirmed, setCopyConfirmed] = useState(false);
  useEffect(() => {
    setRequestId(crypto.randomUUID());
  }, []);
  const available = typeof campaign.response_limit === "number";
  const checks = savedReadiness(tasks, campaign.ends_at, now);
  return (
    <section className="a-card a-campaign-operations">
      <h2>Campaign operations</h2>
      {!available ? (
        <p>
          Scheduling, intake controls and copying require the campaign
          operations migration. Your current draft editor remains available.
        </p>
      ) : (
        <>
          <div className="a-operations-status">
            <strong>
              Intake: {campaignIntakeState(campaign, responses, now)}
            </strong>
            <span>
              {responses} / {campaign.response_limit} total responses
            </span>
          </div>
          <details>
            <summary>Saved draft launch checklist</summary>
            <ul>
              {checks.map((check) => (
                <li key={check.label}>
                  <strong>{check.ready ? "Ready" : "Needs attention"}</strong> /{" "}
                  {check.label}
                </li>
              ))}
            </ul>
            <p>
              This checks the last saved draft, not unsaved editor changes.
              Publish still requires an explicit action in the editor. A paused
              or full campaign will not accept new responses even after
              publishing.
            </p>
          </details>
          <details>
            <summary>Schedule and response controls</summary>
            <p>
              All times below are UTC. Blank start means immediate availability
              after Publish; blank end means no deadline. Publishing freezes the
              saved version now; its public page becomes available at the start
              time, without a background job. The public page stays readable
              after the deadline, but stops accepting responses.
            </p>
            {canEdit ? (
              <ActionForm
                action={updateCampaignIntake}
                label="Save intake settings"
                submitDisabled={!confirmed}
                onSuccess={() => setConfirmed(false)}
              >
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="campaignId" value={campaign.id} />
                <div className="a-operations-fields">
                  <label>
                    Starts at (UTC)
                    <input
                      type="datetime-local"
                      step="1"
                      name="startsAt"
                      defaultValue={utcInput(campaign.starts_at)}
                      onChange={() => setConfirmed(false)}
                    />
                  </label>
                  <label>
                    Ends at (UTC)
                    <input
                      type="datetime-local"
                      step="1"
                      name="endsAt"
                      defaultValue={utcInput(campaign.ends_at)}
                      onChange={() => setConfirmed(false)}
                    />
                  </label>
                </div>
                <div className="a-operations-fields">
                  <label>
                    Response limit
                    <input
                      type="number"
                      name="limit"
                      min={1}
                      max={10000}
                      required
                      defaultValue={campaign.response_limit}
                      onChange={() => setConfirmed(false)}
                    />
                  </label>
                  <label>
                    Response intake
                    <select
                      name="paused"
                      defaultValue={campaign.responses_paused ? "on" : "off"}
                      onChange={() => setConfirmed(false)}
                    >
                      <option value="off">Accept while window is open</option>
                      <option value="on">Pause new responses</option>
                    </select>
                  </label>
                </div>
                <p>
                  Settings apply immediately to a published campaign. Moving its
                  start into the future hides its page until then. Lowering the
                  limit below the current total closes intake without deleting
                  responses. Draft and archived campaigns stay private.
                </p>
                <label className="a-operations-confirm">
                  <input
                    type="checkbox"
                    name="confirmed"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  I reviewed these intake changes and their immediate public
                  effect.
                </label>
              </ActionForm>
            ) : (
              <dl>
                <dt>Starts at (UTC)</dt>
                <dd>
                  {campaign.starts_at
                    ? new Date(campaign.starts_at).toISOString()
                    : "After Publish"}
                </dd>
                <dt>Ends at (UTC)</dt>
                <dd>
                  {campaign.ends_at
                    ? new Date(campaign.ends_at).toISOString()
                    : "No deadline"}
                </dd>
                <p>Your viewer role cannot change intake settings.</p>
              </dl>
            )}
          </details>
          <details>
            <summary>Duplicate saved campaign</summary>
            <p>
              Create a separate draft in the same project with new task IDs.
              Copies saved copy/tasks only: no participant responses,
              publication, schedule, notes or AI request. Save your editor
              changes first.
            </p>
            {canEdit ? (
              <ActionForm
                action={duplicateCampaign}
                label="Create campaign copy"
                pendingLabel="Creating copy..."
                submitDisabled={!copyConfirmed || !requestId}
              >
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="campaignId" value={campaign.id} />
                <input type="hidden" name="requestId" value={requestId} />
                <label>
                  Copy title
                  <input
                    name="title"
                    minLength={2}
                    maxLength={120}
                    defaultValue={`${campaign.title.slice(0, 110)} copy`}
                    onChange={() => setCopyConfirmed(false)}
                  />
                </label>
                <label>
                  Copy handle
                  <input
                    name="slug"
                    minLength={2}
                    maxLength={48}
                    defaultValue={`${campaign.slug.slice(0, 36)}-copy`}
                    onChange={() => setCopyConfirmed(false)}
                  />
                </label>
                <label className="a-operations-confirm">
                  <input
                    type="checkbox"
                    name="confirmed"
                    checked={copyConfirmed}
                    onChange={(e) => setCopyConfirmed(e.target.checked)}
                  />
                  I confirm copying the last saved draft.
                </label>
              </ActionForm>
            ) : (
              <p>Your viewer role cannot duplicate campaigns.</p>
            )}
          </details>
        </>
      )}
    </section>
  );
}

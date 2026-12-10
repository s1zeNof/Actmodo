"use client";
import { ActionForm } from "../application/forms";
import { adminMutation } from "../../lib/admin/actions";
import { useState } from "react";
export function AdminControls({
  operation,
  targetId,
  current,
  aiEnabled = false,
  plans = [],
  disabled = false,
}: {
  operation: "access" | "workspace" | "campaign";
  targetId: string;
  current: string;
  aiEnabled?: boolean;
  plans?: {
    key: string;
    project_limit: number;
    member_limit: number;
    ai_request_limit: number;
  }[];
  disabled?: boolean;
}) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <ActionForm
      action={adminMutation}
      label="Apply change"
      submitDisabled={disabled || !confirmed}
      onSuccess={() => setConfirmed(false)}
      className="a-admin-controls"
    >
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="targetId" value={targetId} />
      <label>
        {operation === "workspace"
          ? "Assigned plan"
          : operation === "access"
            ? "Application access"
            : "Moderation action"}
        <select
          name="value"
          aria-label={
            operation === "workspace"
              ? "Assigned plan"
              : operation === "access"
                ? "Application access"
                : "Moderation action"
          }
          defaultValue={current === "published" ? "archived" : current}
          onChange={() => setConfirmed(false)}
        >
          {operation === "access" && (
            <>
              <option value="enable">Approve Early Access</option>
              <option value="disable">Close access</option>
            </>
          )}
          {operation === "workspace" &&
            plans.map((plan) => (
              <option value={plan.key} key={plan.key}>
                {plan.key} · {plan.project_limit} projects / {plan.member_limit}{" "}
                members / {plan.ai_request_limit} AI units
              </option>
            ))}
          {operation === "campaign" && (
            <>
              <option value="archived">Archive / stop participation</option>
              <option value="draft">Return to draft</option>
            </>
          )}
        </select>
      </label>
      {operation === "workspace" && (
        <label>
          Workspace AI feature
          <select
            name="ai"
            aria-label="Workspace AI feature"
            defaultValue={aiEnabled ? "on" : "off"}
            onChange={() => setConfirmed(false)}
          >
            <option value="off">Disabled</option>
            <option value="on">Enabled (global approval still required)</option>
          </select>
        </label>
      )}
      <label className="a-admin-confirm">
        <input
          type="checkbox"
          name="confirmed"
          required
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        I reviewed this administrative change.
      </label>
      {disabled && (
        <p>
          Confirm this existing account in Supabase before approving access.
        </p>
      )}
    </ActionForm>
  );
}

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
  overrides = {},
  status = "active",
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
    campaign_limit: number;
  }[];
  disabled?: boolean;
  overrides?: {
    project?: number | null;
    member?: number | null;
    ai?: number | null;
    campaign?: number | null;
  };
  status?: "active" | "suspended";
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
        <>
          <label>
            Workspace status
            <select
              name="status"
              aria-label="Workspace status"
              defaultValue={status}
              onChange={() => setConfirmed(false)}
            >
              <option value="active">Active</option>
              <option value="suspended">
                Suspended (blocks workspace and public campaigns)
              </option>
            </select>
          </label>
          <label>
            Workspace AI feature
            <select
              name="ai"
              aria-label="Workspace AI feature"
              defaultValue={aiEnabled ? "on" : "off"}
              onChange={() => setConfirmed(false)}
            >
              <option value="off">Disabled</option>
              <option value="on">
                Enabled (global approval still required)
              </option>
            </select>
          </label>
          <p className="a-form-note a-admin-override-note">
            Optional overrides apply only to this workspace. Leave a field blank
            to inherit its assigned plan.
          </p>
          <div className="a-admin-overrides">
            <label>
              Project limit override
              <input
                type="number"
                name="projectOverride"
                min={1}
                max={100}
                defaultValue={overrides.project ?? ""}
                placeholder="Inherit plan"
                onChange={() => setConfirmed(false)}
              />
            </label>
            <label>
              Member limit override
              <input
                type="number"
                name="memberOverride"
                min={1}
                max={1000}
                defaultValue={overrides.member ?? ""}
                placeholder="Inherit plan"
                onChange={() => setConfirmed(false)}
              />
            </label>
            <label>
              AI draft attempts override
              <input
                type="number"
                name="aiOverride"
                min={0}
                max={100000}
                defaultValue={overrides.ai ?? ""}
                placeholder="Inherit plan"
                onChange={() => setConfirmed(false)}
              />
            </label>
            <label>
              Campaign limit override
              <input
                type="number"
                name="campaignOverride"
                min={1}
                max={1000}
                defaultValue={overrides.campaign ?? ""}
                placeholder="Inherit plan"
                onChange={() => setConfirmed(false)}
              />
            </label>
          </div>
        </>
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

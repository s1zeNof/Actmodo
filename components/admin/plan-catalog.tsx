"use client";
import { useState } from "react";
import { ActionForm } from "../application/forms";
import { adminMutation } from "../../lib/admin/actions";

export type AdminPlan = {
  key: string;
  project_limit: number;
  member_limit: number;
  ai_request_limit: number;
  campaign_limit: number;
  assigned_workspaces?: number;
};

export function PlanCatalog({ plans }: { plans: AdminPlan[] }) {
  return (
    <div className="a-admin-plan-catalog">
      <section className="a-admin-plan-intro">
        <h3>Plan allowances</h3>
        <p>
          Edit limits here and assign plans to workspaces. AI values are total
          campaign draft attempts in this Early Access release; they do not
          reset automatically and are not paid subscriptions.
        </p>
      </section>
      {plans.map((plan) => (
        <PlanEditor key={plan.key} plan={plan} />
      ))}
      <PlanEditor />
    </div>
  );
}

function PlanEditor({ plan }: { plan?: AdminPlan }) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <article className="a-admin-plan-card">
      <div className="a-admin-plan-title">
        <h3>{plan ? plan.key : "Create a plan"}</h3>
        {plan && (
          <span>
            {plan.assigned_workspaces || 0} assigned workspace
            {plan.assigned_workspaces === 1 ? "" : "s"}
          </span>
        )}
      </div>
      <ActionForm
        action={adminMutation}
        label={plan ? "Save plan limits" : "Create plan"}
        className="a-admin-plan-form"
        submitDisabled={!confirmed}
        onSuccess={() => setConfirmed(false)}
      >
        <input type="hidden" name="operation" value="plan" />
        {plan ? (
          <>
            <input type="hidden" name="value" value={plan.key} />
            <label>
              Plan key
              <input value={plan.key} disabled aria-label="Plan key" />
            </label>
          </>
        ) : (
          <label>
            New plan key
            <input
              name="value"
              required
              minLength={2}
              maxLength={48}
              pattern="[a-z][a-z0-9_]{1,47}"
              placeholder="e.g. early_access_plus"
            />
          </label>
        )}
        <div className="a-admin-plan-limits">
          <label>
            Projects
            <input
              name="projectLimit"
              type="number"
              required
              min={1}
              max={100}
              defaultValue={plan?.project_limit ?? 3}
            />
          </label>
          <label>
            Members
            <input
              name="memberLimit"
              type="number"
              required
              min={1}
              max={1000}
              defaultValue={plan?.member_limit ?? 5}
            />
          </label>
          <label>
            AI draft attempts
            <input
              name="aiLimit"
              type="number"
              required
              min={0}
              max={100000}
              defaultValue={plan?.ai_request_limit ?? 0}
            />
          </label>
          <label>
            Campaigns
            <input
              name="campaignLimit"
              type="number"
              required
              min={1}
              max={1000}
              defaultValue={plan?.campaign_limit ?? 25}
            />
          </label>
        </div>
        <label className="a-admin-confirm">
          <input
            type="checkbox"
            name="confirmed"
            required
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          I reviewed this plan change.
        </label>
      </ActionForm>
    </article>
  );
}

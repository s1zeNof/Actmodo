"use client";
import {
  useActionState,
  startTransition,
  useState,
  type ReactNode,
} from "react";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import type { ActionState } from "../../lib/application/validation";
import { createWorkspace } from "../../lib/application/actions";
export function ActionForm({
  action,
  children,
  label = "Save changes",
  pendingLabel = "Saving…",
  className = "",
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  label?: string;
  pendingLabel?: string;
  className?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form
      className={`a-form ${className}`}
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      <fieldset disabled={pending}>
        {children}
        <button className="a-button" type="submit">
          {pending ? <LoaderCircle className="a-spin" size={16} /> : null}
          {pending ? pendingLabel : label}
          {!pending && <ArrowRight size={15} />}
        </button>
      </fieldset>
      <p
        className={state.error ? "a-message error" : "a-message"}
        role="status"
      >
        {state.error || state.success || ""}
      </p>
    </form>
  );
}
export function OnboardingForm() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({
    displayName: "",
    workspaceName: "",
    workspaceSlug: "",
    projectName: "",
  });
  const update = (key: keyof typeof values, value: string) =>
    setValues((previous) => ({ ...previous, [key]: value }));
  const labels = ["Your workspace", "Your first project", "Ready to begin"];
  return (
    <div className="a-onboarding-form">
      <div className="a-steps">
        {labels.map((label, index) => (
          <span key={label} className={index <= step ? "active" : ""}>
            <i>{index < step ? <Check size={12} /> : index + 1}</i>
            {label}
          </span>
        ))}
      </div>
      <ActionForm action={createWorkspace} label="Create workspace">
        {step !== 0 && (
          <>
            <input
              type="hidden"
              name="displayName"
              value={values.displayName}
            />
            <input
              type="hidden"
              name="workspaceName"
              value={values.workspaceName}
            />
            <input
              type="hidden"
              name="workspaceSlug"
              value={values.workspaceSlug}
            />
          </>
        )}
        {step !== 1 && (
          <input type="hidden" name="projectName" value={values.projectName} />
        )}
        {step === 0 && (
          <>
            <label>
              Your name
              <input
                name="displayName"
                required
                maxLength={80}
                value={values.displayName}
                onChange={(e) => update("displayName", e.target.value)}
                autoComplete="name"
              />
            </label>
            <label>
              Workspace name
              <input
                name="workspaceName"
                required
                minLength={2}
                maxLength={80}
                value={values.workspaceName}
                onChange={(e) => {
                  const name = e.target.value;
                  setValues((v) => ({
                    ...v,
                    workspaceName: name,
                    workspaceSlug: name
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, "")
                      .slice(0, 48),
                  }));
                }}
                placeholder="Your team or organization"
              />
            </label>
            <label>
              Workspace handle
              <input
                name="workspaceSlug"
                pattern="[a-z0-9][a-z0-9-]{1,47}"
                required
                value={values.workspaceSlug}
                onChange={(e) => update("workspaceSlug", e.target.value)}
                placeholder="your-team"
              />
            </label>
          </>
        )}
        {step === 1 && (
          <>
            <h2>Give your first project a home.</h2>
            <p>A project holds its own context, campaigns and feedback.</p>
            <label>
              Project name
              <input
                name="projectName"
                required
                minLength={2}
                maxLength={80}
                value={values.projectName}
                onChange={(e) => update("projectName", e.target.value)}
                placeholder="Your product or protocol"
              />
            </label>
          </>
        )}
        {step === 2 && (
          <div className="a-review">
            <h2>{values.workspaceName}</h2>
            <p>Workspace handle: {values.workspaceSlug}</p>
            <p>
              First project: <strong>{values.projectName}</strong>
            </p>
            <p>
              You will be the owner. Your project context can be added next.
            </p>
          </div>
        )}
        <div className="a-form-navigation">
          {step > 0 && (
            <button
              type="button"
              className="a-button secondary"
              onClick={() => setStep(step - 1)}
            >
              Back
            </button>
          )}
          {step < 2 && (
            <button
              type="button"
              className="a-button"
              onClick={(e) => {
                const form = e.currentTarget.closest("form");
                if (form?.reportValidity()) setStep(step + 1);
              }}
            >
              Continue <ArrowRight size={15} />
            </button>
          )}
        </div>
        <style>{`.a-onboarding-form ${step < 2 ? '.a-form fieldset > button[type="submit"]{display:none}' : ".a-form-navigation{margin-bottom:16px}"}`}</style>
      </ActionForm>
    </div>
  );
}

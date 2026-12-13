"use client";
import {
  useActionState,
  startTransition,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import type { ActionState } from "../../lib/application/validation";
import { LogoPicker } from "./logo-picker";
import { createWorkspace } from "../../lib/application/actions";
export function ActionForm({
  action,
  children,
  label = "Save changes",
  pendingLabel = "Saving…",
  className = "",
  secondaryAction,
  hideSubmit = false,
  externalError = "",
  submitDisabled = false,
  onSuccess,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  label?: string;
  pendingLabel?: string;
  className?: string;
  secondaryAction?: ReactNode;
  hideSubmit?: boolean;
  externalError?: string;
  submitDisabled?: boolean;
  onSuccess?: () => void;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const successCallback = useRef(onSuccess);
  successCallback.current = onSuccess;
  useEffect(() => {
    if (state.success) successCallback.current?.();
  }, [state]);
  const message = externalError || state.error || state.success || "";
  const isError = Boolean(externalError || state.error);
  return (
    <form
      noValidate
      className={`a-form ${className}`}
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(
          event.currentTarget,
          (event.nativeEvent as SubmitEvent).submitter,
        );
        startTransition(() => dispatch(data));
      }}
    >
      <fieldset disabled={pending}>
        {children}
        {(secondaryAction || !hideSubmit) && (
          <div className="a-form-actions">
            {secondaryAction}
            {!hideSubmit && (
              <button
                className="a-button"
                type="submit"
                disabled={submitDisabled}
              >
                {pending ? <LoaderCircle className="a-spin" size={16} /> : null}
                {pending ? pendingLabel : label}
                {!pending && <ArrowRight size={15} />}
              </button>
            )}
          </div>
        )}
      </fieldset>
      <p className={isError ? "a-message error" : "a-message"} role="status">
        {message}
      </p>
    </form>
  );
}
const ONBOARDING_STORAGE_KEY = "actmodo:onboarding-draft";
const EMPTY_ONBOARDING = {
  displayName: "",
  workspaceName: "",
  workspaceSlug: "",
  projectName: "",
};
export function OnboardingForm({
  existingSlugs = [],
  defaultDisplayName = "",
}: {
  existingSlugs?: string[];
  defaultDisplayName?: string;
} = {}) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({
    ...EMPTY_ONBOARDING,
    displayName: defaultDisplayName,
  });
  const [stepError, setStepError] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          step?: number;
          savedAt?: number;
          values?: Partial<typeof EMPTY_ONBOARDING>;
        };
        const slug = String(parsed.values?.workspaceSlug || "")
          .trim()
          .toLowerCase();
        const alreadyCreated = Boolean(slug && existingSlugs.includes(slug));
        const expired =
          typeof parsed.savedAt === "number" &&
          Date.now() - parsed.savedAt > 30 * 60 * 1000;

        if (alreadyCreated || expired) {
          window.sessionStorage.removeItem(ONBOARDING_STORAGE_KEY);
          setValues({
            ...EMPTY_ONBOARDING,
            displayName: defaultDisplayName,
          });
          setStep(0);
        } else if (parsed.values) {
          const hasDraftContent = Boolean(
            parsed.values.workspaceName ||
              parsed.values.workspaceSlug ||
              parsed.values.projectName,
          );
          if (hasDraftContent) {
            setValues({
              displayName: String(
                parsed.values.displayName || defaultDisplayName || "",
              ),
              workspaceName: String(parsed.values.workspaceName || ""),
              workspaceSlug: String(parsed.values.workspaceSlug || ""),
              projectName: String(parsed.values.projectName || ""),
            });
            if (
              typeof parsed.step === "number" &&
              parsed.step >= 0 &&
              parsed.step <= 2
            ) {
              setStep(parsed.step);
            }
          }
        }
      }
    } catch {
      /* Ignore storage access errors in private browsing. */
    } finally {
      setHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const hasDraft = Boolean(
        values.workspaceName.trim() ||
          values.workspaceSlug.trim() ||
          values.projectName.trim(),
      );
      if (!hasDraft) {
        window.sessionStorage.removeItem(ONBOARDING_STORAGE_KEY);
        return;
      }
      window.sessionStorage.setItem(
        ONBOARDING_STORAGE_KEY,
        JSON.stringify({ step, values, savedAt: Date.now() }),
      );
    } catch {
      /* Ignore storage quota errors. */
    }
  }, [hydrated, step, values]);

  const update = (key: keyof typeof values, value: string) => {
    setStepError("");
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const nextStep = () => {
    if (step === 0) {
      if (!values.displayName.trim()) {
        setStepError("Enter your name to continue.");
        return;
      }
      if (values.workspaceName.trim().length < 2) {
        setStepError("Workspace name must be at least 2 characters.");
        return;
      }
      if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(values.workspaceSlug.trim())) {
        setStepError(
          "Workspace handle must use 2–48 lowercase letters, numbers, or hyphens.",
        );
        return;
      }
    }
    if (step === 1 && values.projectName.trim().length < 2) {
      setStepError("Project name must be at least 2 characters.");
      return;
    }
    setStepError("");
    setStep(step + 1);
  };

  const labels = ["Your workspace", "Your first project", "Ready to begin"];
  return (
    <div className="a-onboarding-form">
      <div className="a-steps" aria-label="Onboarding progress">
        {labels.map((label, index) => {
          const stateClass =
            index < step ? "done" : index === step ? "current" : "";
          return (
            <div key={label} className={`a-step-item ${stateClass}`}>
              <span className="a-step-node">
                <i>{index < step ? <Check size={12} /> : index + 1}</i>
                <span>{label}</span>
              </span>
              {index < labels.length - 1 && (
                <span
                  className={`a-step-line ${index < step ? "done" : ""}`}
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>
      <ActionForm
        action={createWorkspace}
        label="Create workspace"
        hideSubmit={step < 2}
        externalError={stepError}
        secondaryAction={
          <>
            {step > 0 && (
              <button
                type="button"
                className="a-button secondary"
                onClick={() => {
                  setStepError("");
                  setStep(step - 1);
                }}
              >
                Back
              </button>
            )}
            {step < 2 && (
              <button type="button" className="a-button" onClick={nextStep}>
                Continue <ArrowRight size={15} />
              </button>
            )}
          </>
        }
      >
        <div hidden={step !== 0}>
          <LogoPicker />
        </div>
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
      </ActionForm>
    </div>
  );
}

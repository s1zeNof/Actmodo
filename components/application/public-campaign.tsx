"use client";
import {
  useActionState,
  startTransition,
  useState,
  useEffect,
  useRef,
} from "react";
import { ArrowRight, Clock, LoaderCircle } from "lucide-react";
import type { PublishedCampaign } from "../../lib/application/data";
import {
  DEFAULT_CAMPAIGN_THEME,
  type CampaignTheme,
} from "../../lib/application/campaign-theme";
import type { TaskOutcome } from "../../lib/application/validation";
import { CampaignSteps, CampaignThankYou } from "./campaign-presentation";
import { submitCampaignEntry } from "../../lib/application/actions";
import { saveParticipantProgress } from "../../lib/application/profile-actions";
import { analyticsEvent } from "../../lib/analytics/client";

function formatDeadlineUtc(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCDate())} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function CountdownBanner({ endsAt }: { endsAt: string }) {
  const targetMs = Date.parse(endsAt);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    if (!Number.isFinite(targetMs)) return;
    const tick = () => setRemainingMs(Math.max(0, targetMs - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  const totalSec = remainingMs === null ? null : Math.floor(remainingMs / 1000);
  const days = totalSec === null ? 0 : Math.floor(totalSec / 86400);
  const hours = totalSec === null ? 0 : Math.floor((totalSec % 86400) / 3600);
  const mins = totalSec === null ? 0 : Math.floor((totalSec % 3600) / 60);
  const secs = totalSec === null ? 0 : totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const ended = totalSec !== null && totalSec <= 0;

  return (
    <div className="p-countdown-bar" role="timer" aria-live="off">
      <div className="p-countdown-meta">
        <span className={`p-countdown-dot ${ended ? "ended" : ""}`} aria-hidden="true" />
        <Clock size={14} className="p-countdown-icon" aria-hidden="true" />
        <div className="p-countdown-copy">
          <strong>{ended ? "Response window ended" : "Responses close in"}</strong>
          <span>{formatDeadlineUtc(endsAt)}</span>
        </div>
      </div>
      {totalSec !== null && !ended && (
        <div className="p-countdown-units" aria-label="Time remaining">
          {days > 0 && (
            <div className="p-countdown-unit">
              <strong>{pad(days)}</strong>
              <span>d</span>
            </div>
          )}
          <div className="p-countdown-unit">
            <strong>{pad(hours)}</strong>
            <span>h</span>
          </div>
          <div className="p-countdown-unit">
            <strong>{pad(mins)}</strong>
            <span>m</span>
          </div>
          <div className="p-countdown-unit">
            <strong>{pad(secs)}</strong>
            <span>s</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function PublicCampaignForm({
  data,
  theme = DEFAULT_CAMPAIGN_THEME,
  signedIn = false,
  initialProgress = null,
}: {
  data: PublishedCampaign;
  theme?: CampaignTheme;
  signedIn?: boolean;
  initialProgress?: {
    outcomes?: Record<string, TaskOutcome>;
    notes?: Record<string, string>;
    interactiveAnswers?: Record<string, string>;
  } | null;
}) {
  const storageKey = `actmodo.progress.${data.workspace_slug}.${data.campaign.slug}.v${data.campaign.revision}`;
  const [outcomes, setOutcomes] = useState<Record<string, TaskOutcome>>(
    () => initialProgress?.outcomes || {},
  );
  const [notes, setNotes] = useState<Record<string, string>>(
    () => initialProgress?.notes || {},
  );
  const [interactiveAnswers, setInteractiveAnswers] = useState<
    Record<string, string>
  >(() => initialProgress?.interactiveAnswers || {});
  const [state, dispatch, pending] = useActionState(submitCampaignEntry, {});
  const [requestId, setRequestId] = useState("");
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      initialProgress &&
      (Object.keys(initialProgress.outcomes || {}).length > 0 ||
        Object.keys(initialProgress.interactiveAnswers || {}).length > 0)
    ) {
      return;
    }
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.outcomes && typeof parsed.outcomes === "object")
          setOutcomes(parsed.outcomes);
        if (parsed.notes && typeof parsed.notes === "object")
          setNotes(parsed.notes);
        if (parsed.answers && typeof parsed.answers === "object")
          setInteractiveAnswers(parsed.answers);
      }
    } catch {
      /* Ignore storage access restrictions. */
    }
  }, [storageKey, initialProgress]);

  useEffect(() => {
    if (state.success) {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      analyticsEvent("campaign_response_submit", { section: "campaign" });
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        /* Ignore storage errors. */
      }
    }
  }, [state.success, storageKey]);
  useEffect(() => {
    setRequestId(crypto.randomUUID());
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  const persist = (
    nextOutcomes: Record<string, TaskOutcome>,
    nextNotes: Record<string, string>,
    nextAnswers: Record<string, string>,
  ) => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          outcomes: nextOutcomes,
          notes: nextNotes,
          answers: nextAnswers,
        }),
      );
    } catch {
      /* Ignore storage quota errors. */
    }
    if (signedIn) {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => {
        void saveParticipantProgress({
          workspaceSlug: data.workspace_slug,
          campaignSlug: data.campaign.slug,
          revision: data.campaign.revision,
          outcomes: nextOutcomes,
          notes: nextNotes,
          interactiveAnswers: nextAnswers,
        });
      }, 800);
    }
  };

  const selectOutcome = (taskId: string, next: TaskOutcome) => {
    setOutcomes((prev) => {
      const copy = { ...prev };
      if (copy[taskId] === next) delete copy[taskId];
      else copy[taskId] = next;
      persist(copy, notes, interactiveAnswers);
      return copy;
    });
  };

  const updateNote = (taskId: string, value: string) => {
    setNotes((prev) => {
      const next = { ...prev, [taskId]: value };
      persist(outcomes, next, interactiveAnswers);
      return next;
    });
  };

  const handleInteractiveAnswer = (
    taskId: string,
    answer: string,
    formattedNote: string,
  ) => {
    const nextAnswers = { ...interactiveAnswers, [taskId]: answer };
    const nextOutcomes: Record<string, TaskOutcome> = {
      ...outcomes,
      [taskId]: "done",
    };
    const nextNotes = { ...notes, [taskId]: formattedNote };
    setInteractiveAnswers(nextAnswers);
    setOutcomes(nextOutcomes);
    setNotes(nextNotes);
    persist(nextOutcomes, nextNotes, nextAnswers);
  };

  const handleClearInteractive = (taskId: string) => {
    const nextOutcomes = { ...outcomes };
    if (nextOutcomes[taskId] === "done") delete nextOutcomes[taskId];
    setOutcomes(nextOutcomes);
    persist(nextOutcomes, notes, interactiveAnswers);
  };

  const handleProofDraftChange = (taskId: string, rawDraft: string) => {
    const nextAnswers = { ...interactiveAnswers, [taskId]: rawDraft };
    setInteractiveAnswers(nextAnswers);
    persist(outcomes, notes, nextAnswers);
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

  const nonStuckTasks = data.tasks.filter(
    (t) =>
      outcomes[t.id] !== "stuck" &&
      t.kind !== "quiz" &&
      t.kind !== "poll" &&
      t.kind !== "rating" &&
      t.kind !== "proof" &&
      t.kind !== "bug_report",
  );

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
          <CountdownBanner endsAt={data.intake.ends_at} />
        )}
        {signedIn && (
          <p className="p-muted" style={{ margin: "-8px 0 0", fontSize: 12 }}>
            Signed in with Actmodo — your step progress syncs across devices and
            completed campaigns appear in your private profile.
          </p>
        )}
        <CampaignSteps
          tasks={data.tasks}
          outcomes={outcomes}
          notes={notes}
          interactiveAnswers={interactiveAnswers}
          onSelectOutcome={selectOutcome}
          onNoteChange={(id, value) => {
            const task = data.tasks.find((t) => t.id === id);
            if (
              (task?.kind === "proof" || task?.kind === "bug_report") &&
              outcomes[id] !== "stuck"
            ) {
              handleProofDraftChange(id, value);
              return;
            }
            updateNote(id, value);
          }}
          onInteractiveAnswer={handleInteractiveAnswer}
          onClearInteractive={handleClearInteractive}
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
          <p className="p-form-note"><a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> ? <a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a></p>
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

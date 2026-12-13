import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Info,
  Minus,
} from "lucide-react";
import type { CampaignDraft } from "../../lib/ai/provider";
import type { CampaignTheme } from "../../lib/application/campaign-theme";
import type { TaskOutcome } from "../../lib/application/validation";

export function CampaignBanner({ theme }: { theme: CampaignTheme }) {
  if (theme.bannerStyle === "none") return null;
  if (theme.bannerStyle === "image" && theme.bannerImageUrl) {
    return (
      <div className="p-banner p-banner-image">
        <img src={theme.bannerImageUrl} alt="" />
      </div>
    );
  }
  return <div className="p-banner p-banner-gradient" aria-hidden="true" />;
}

export function CampaignIntro({
  title,
  goal,
  summary,
  eyebrow,
}: {
  title: string;
  goal: string;
  summary: string;
  eyebrow?: string;
}) {
  return (
    <section className="p-hero">
      <span className="p-eyebrow">{eyebrow?.trim() || "Community campaign"}</span>
      <h1>{title || "Your campaign title"}</h1>
      {goal && <p className="p-goal">{goal}</p>}
      {summary && <p className="p-summary">{summary}</p>}
    </section>
  );
}

export function CampaignQuickLinks({
  links,
  preview = false,
}: {
  links: CampaignTheme["quickLinks"];
  preview?: boolean;
}) {
  const valid = links.filter((l) => l.label.trim() && l.url.startsWith("https://"));
  if (!valid.length) return null;
  return (
    <div className="p-quick-links" aria-label="Campaign resources">
      {valid.map((link, index) =>
        preview ? (
          <span key={index} className="p-quick-link">
            {link.label} <ArrowUpRight size={13} />
          </span>
        ) : (
          <a
            key={index}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-quick-link"
          >
            {link.label} <ArrowUpRight size={13} />
          </a>
        ),
      )}
    </div>
  );
}

export function CampaignCallout({
  title,
  body,
}: {
  title?: string;
  body?: string;
}) {
  if (!title?.trim() && !body?.trim()) return null;
  return (
    <aside className="p-callout">
      <Info size={16} className="p-callout-icon" />
      <div>
        {title?.trim() && <strong>{title}</strong>}
        {body?.trim() && <p>{body}</p>}
      </div>
    </aside>
  );
}

export function CampaignFaq({ items }: { items: CampaignTheme["faq"] }) {
  const valid = items.filter((item) => item.question.trim() && item.answer.trim());
  if (!valid.length) return null;
  return (
    <section className="p-faq-card">
      <h2>Frequently asked questions</h2>
      <div className="p-faq-list">
        {valid.map((item, index) => (
          <details key={index} className="p-faq-item">
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function CampaignThankYou({
  theme,
  fallbackMessage,
  preview = false,
}: {
  theme: CampaignTheme;
  fallbackMessage?: string;
  preview?: boolean;
}) {
  const title = theme.thankYouTitle.trim() || "Thank you for participating";
  const message =
    theme.thankYouMessage.trim() ||
    fallbackMessage ||
    "Submission recorded. Thank you for helping shape this product.";
  const hasCta =
    theme.thankYouCtaLabel.trim() &&
    theme.thankYouCtaUrl.startsWith("https://");

  return (
    <div className="p-success-card" role="status">
      <CheckCircle2 size={28} />
      <h2>{title}</h2>
      <p>{message}</p>
      {hasCta &&
        (preview ? (
          <span className="p-button">
            {theme.thankYouCtaLabel} <ArrowUpRight size={15} />
          </span>
        ) : (
          <a
            href={theme.thankYouCtaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-button"
          >
            {theme.thankYouCtaLabel} <ArrowUpRight size={15} />
          </a>
        ))}
    </div>
  );
}

type Task = CampaignDraft["tasks"][number] & { id: string };

export function CampaignSteps({
  tasks,
  completed = [],
  outcomes = {},
  notes = {},
  onToggle,
  onSelectOutcome,
  onNoteChange,
  preview = false,
}: {
  tasks: Task[];
  completed?: string[];
  outcomes?: Record<string, TaskOutcome>;
  notes?: Record<string, string>;
  onToggle?: (id: string) => void;
  onSelectOutcome?: (id: string, outcome: TaskOutcome) => void;
  onNoteChange?: (id: string, value: string) => void;
  preview?: boolean;
}) {
  const resolveOutcome = (taskId: string): TaskOutcome | undefined =>
    outcomes[taskId] ?? (completed.includes(taskId) ? "done" : undefined);

  const handleSelect = (taskId: string, next: TaskOutcome) => {
    if (preview) return;
    if (onSelectOutcome) {
      onSelectOutcome(taskId, next);
      return;
    }
    if (next === "done") onToggle?.(taskId);
  };

  return (
    <div className="p-task-list">
      <h2>Campaign steps</h2>
      <p className="p-muted">
        Mark each step as <strong>Done</strong> when completed, or{" "}
        <strong>Got stuck</strong> with a short note if something blocked you.
      </p>
      {tasks.length === 0 && (
        <p className="p-muted">Add a task to see it here.</p>
      )}
      {tasks.map((task, index) => {
        const outcome = resolveOutcome(task.id);
        return (
          <div
            key={task.id}
            className={`p-task-card ${outcome ? `outcome-${outcome}` : ""}`}
          >
            {!preview && outcome === "done" && (
              <input type="hidden" name="completedTaskIds" value={task.id} />
            )}
            {!preview && outcome && (
              <input
                type="hidden"
                name={`taskOutcome:${task.id}`}
                value={outcome}
              />
            )}
            <div className="p-task-body">
              <div className="p-task-meta">
                <span className="p-badge">{task.kind}</span>
                <span>Step {index + 1}</span>
                {task.required ? (
                  <span className="p-required">Required</span>
                ) : (
                  <span className="p-optional">Optional</span>
                )}
              </div>
              <strong>{task.title || "Untitled step"}</strong>
              {task.instruction && <p>{task.instruction}</p>}
              <div
                className="p-outcome-group"
                role="group"
                aria-label={`Outcome for step ${index + 1}`}
              >
                <button
                  type="button"
                  disabled={preview}
                  aria-pressed={outcome === "done"}
                  className={`p-outcome-btn done ${outcome === "done" ? "active" : ""}`}
                  onClick={() => handleSelect(task.id, "done")}
                >
                  <Check size={14} /> Done
                </button>
                <button
                  type="button"
                  disabled={preview}
                  aria-pressed={outcome === "stuck"}
                  className={`p-outcome-btn stuck ${outcome === "stuck" ? "active" : ""}`}
                  onClick={() => handleSelect(task.id, "stuck")}
                >
                  <AlertCircle size={14} /> Got stuck
                </button>
                {!task.required && (
                  <button
                    type="button"
                    disabled={preview}
                    aria-pressed={outcome === "skipped"}
                    className={`p-outcome-btn skipped ${outcome === "skipped" ? "active" : ""}`}
                    onClick={() => handleSelect(task.id, "skipped")}
                  >
                    <Minus size={14} /> Skip
                  </button>
                )}
              </div>
              {!preview && outcome === "stuck" && (
                <label className="p-stuck-note">
                  <span>
                    What blocked you or felt confusing?{" "}
                    {task.required && (
                      <em className="p-stuck-required">(required to submit)</em>
                    )}
                  </span>
                  <textarea
                    name={`taskResponse:${task.id}`}
                    value={notes[task.id] || ""}
                    onChange={(e) => onNoteChange?.(task.id, e.target.value)}
                    maxLength={2000}
                    rows={2}
                    placeholder="Briefly describe the issue, error, or confusing step..."
                  />
                </label>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

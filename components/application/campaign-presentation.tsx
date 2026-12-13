"use client";
import { useRef, useState } from "react";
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
import { RichText } from "./rich-text";

export function CampaignBanner({
  theme,
  editable = false,
  onAdjust,
}: {
  theme: CampaignTheme;
  editable?: boolean;
  onAdjust?: (patch: {
    bannerPositionX?: number;
    bannerPositionY?: number;
    bannerZoom?: number;
  }) => void;
}) {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    width: number;
    height: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  if (theme.bannerStyle === "none") return null;
  if (theme.bannerStyle === "image" && theme.bannerImageUrl) {
    const posX = theme.bannerPositionX ?? 50;
    const posY = theme.bannerPositionY ?? 50;
    const zoom = theme.bannerZoom ?? 100;
    const isZoomOut = zoom < 100;
    const clamp = (v: number, min: number, max: number) =>
      Math.max(min, Math.min(max, Math.round(v)));

    return (
      <div
        className={`p-banner p-banner-image ${editable ? "p-banner-editable" : ""} ${dragging ? "dragging" : ""}`}
        onPointerDown={(e) => {
          if (!editable || e.button !== 0 || (e.target as HTMLElement).closest("button"))
            return;
          const rect = e.currentTarget.getBoundingClientRect();
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: posX,
            origY: posY,
            width: Math.max(1, rect.width),
            height: Math.max(1, rect.height),
          };
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!editable || !dragRef.current) return;
          const d = dragRef.current;
          const dxPct = ((e.clientX - d.startX) / d.width) * 100;
          const dyPct = ((e.clientY - d.startY) / d.height) * 100;
          onAdjust?.({
            bannerPositionX: clamp(d.origX - dxPct, 0, 100),
            bannerPositionY: clamp(d.origY - dyPct, 0, 100),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onWheel={(e) => {
          if (!editable) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 5 : -5;
          onAdjust?.({ bannerZoom: clamp(zoom + delta, 50, 200) });
        }}
        onContextMenu={(e) => {
          if (!editable) return;
          e.preventDefault();
          onAdjust?.({
            bannerPositionX: 50,
            bannerPositionY: 50,
            bannerZoom: 100,
          });
        }}
      >
        <img
          src={theme.bannerImageUrl}
          alt=""
          draggable={false}
          style={{
            objectFit: isZoomOut ? "contain" : "cover",
            objectPosition: `${posX}% ${posY}%`,
            transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
            transformOrigin: `${posX}% ${posY}%`,
          }}
        />
        {editable && (
          <div className="p-banner-hud">
            <span>LMB drag · Scroll zoom · RMB reset</span>
            <div className="p-banner-hud-btns">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  onAdjust?.({ bannerZoom: clamp(zoom - 10, 50, 200) })
                }
              >
                −
              </button>
              <span>{zoom}%</span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() =>
                  onAdjust?.({ bannerZoom: clamp(zoom + 10, 50, 200) })
                }
              >
                +
              </button>
              <button
                type="button"
                onClick={() =>
                  onAdjust?.({
                    bannerPositionX: 50,
                    bannerPositionY: 50,
                    bannerZoom: 100,
                  })
                }
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
  return <div className="p-banner p-banner-gradient" aria-hidden="true" />;
}

export function CampaignIntro({
  title,
  summary,
  eyebrow,
}: {
  title: string;
  goal?: string;
  summary: string;
  eyebrow?: string;
}) {
  const intro = summary.trim();
  return (
    <section className="p-hero">
      <span className="p-eyebrow">{eyebrow?.trim() || "Community campaign"}</span>
      <h1>{title || "Your campaign title"}</h1>
      {intro && (
        <p className="p-summary">
          <RichText text={intro} />
        </p>
      )}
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
        {body?.trim() && (
          <p>
            <RichText text={body} />
          </p>
        )}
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

type Task = Omit<CampaignDraft["tasks"][number], "config"> & {
  id: string;
  config?: CampaignDraft["tasks"][number]["config"] | null;
};

export function CampaignSteps({
  tasks,
  completed = [],
  outcomes = {},
  notes = {},
  interactiveAnswers = {},
  onToggle,
  onSelectOutcome,
  onNoteChange,
  onInteractiveAnswer,
  onClearInteractive,
  preview = false,
}: {
  tasks: Task[];
  completed?: string[];
  outcomes?: Record<string, TaskOutcome>;
  notes?: Record<string, string>;
  interactiveAnswers?: Record<string, string>;
  onToggle?: (id: string) => void;
  onSelectOutcome?: (id: string, outcome: TaskOutcome) => void;
  onNoteChange?: (id: string, value: string) => void;
  onInteractiveAnswer?: (id: string, answer: string, formattedNote: string) => void;
  onClearInteractive?: (id: string) => void;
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

  const completedCount = tasks.filter(
    (t) => resolveOutcome(t.id) === "done" || resolveOutcome(t.id) === "stuck",
  ).length;
  const progressPct = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  return (
    <div className="p-task-list">
      <div className="p-steps-head">
        <div>
          <h2>Campaign steps</h2>
          <p className="p-muted">
            Complete each step below, or choose <strong>Got stuck</strong> with
            a short note if something blocked you.
          </p>
        </div>
        {tasks.length > 0 && (
          <div className="p-progress-wrap" aria-live="polite">
            <div className="p-progress-meta">
              <span>
                {completedCount} of {tasks.length} steps addressed
              </span>
              <strong>{progressPct}%</strong>
            </div>
            <div className="p-progress-track" aria-hidden="true">
              <div
                className="p-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>
      {tasks.length === 0 && (
        <p className="p-muted">Add a task to see it here.</p>
      )}
      {tasks.map((task, index) => {
        const outcome = resolveOutcome(task.id);
        const cfg = task.config || {};
        const options = Array.isArray(cfg.options) && cfg.options.length >= 2
          ? cfg.options
          : task.kind === "quiz" || task.kind === "poll"
            ? ["Option A", "Option B"]
            : [];
        const scale = cfg.scale === 10 ? 10 : 5;
        const selectedAnswer = interactiveAnswers[task.id] || "";
        const isInteractive =
          task.kind === "quiz" ||
          task.kind === "poll" ||
          task.kind === "rating" ||
          task.kind === "proof" ||
          task.kind === "bug_report";
        const correctIdx =
          typeof cfg.correctOptionIndex === "number"
            ? cfg.correctOptionIndex
            : 0;
        const selectedQuizIdx =
          task.kind === "quiz" && selectedAnswer !== ""
            ? Number(selectedAnswer)
            : -1;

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
            {!preview && isInteractive && outcome !== "stuck" && notes[task.id] && (
              <input
                type="hidden"
                name={`taskResponse:${task.id}`}
                value={notes[task.id]}
              />
            )}
            <div className="p-task-body">
              <div className="p-task-meta">
                <span className="p-badge">
                  {task.kind === "bug_report" ? "bug report" : task.kind}
                </span>
                <span>Step {index + 1}</span>
                {task.required ? (
                  <span className="p-required">Required</span>
                ) : (
                  <span className="p-optional">Optional</span>
                )}
              </div>
              <strong>{task.title || "Untitled step"}</strong>
              {task.instruction && (
                <p>
                  <RichText text={task.instruction} />
                </p>
              )}
              {Array.isArray(cfg.links) &&
                cfg.links.some(
                  (l) => l.label.trim() && /^https:\/\/[^\s]+$/i.test(l.url.trim()),
                ) && (
                  <div className="p-task-links">
                    {cfg.links
                      .filter(
                        (l) =>
                          l.label.trim() &&
                          /^https:\/\/[^\s]+$/i.test(l.url.trim()),
                      )
                      .map((btn, btnIdx) => {
                        const openNew = btn.newTab !== false;
                        const cls = `p-task-link-btn ${btn.style === "primary" ? "primary" : "secondary"}`;
                        return (
                          <a
                            key={btnIdx}
                            href={btn.url.trim()}
                            className={cls}
                            target={openNew ? "_blank" : undefined}
                            rel={openNew ? "noopener noreferrer" : undefined}
                          >
                            <span>{btn.label.trim()}</span>
                            {openNew && <ArrowUpRight size={13} />}
                          </a>
                        );
                      })}
                  </div>
                )}

              {(task.kind === "quiz" || task.kind === "poll") && (
                <div
                  className="p-choice-list"
                  role="group"
                  aria-label={`${task.kind} options for step ${index + 1}`}
                >
                  {options.map((option, optIdx) => {
                    const isSelected =
                      task.kind === "quiz"
                        ? selectedQuizIdx === optIdx
                        : selectedAnswer === option;
                    const isCorrect =
                      task.kind === "quiz" && isSelected && optIdx === correctIdx;
                    const isWrong =
                      task.kind === "quiz" && isSelected && optIdx !== correctIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={preview}
                        aria-pressed={isSelected}
                        className={`p-choice-btn ${isSelected ? "selected" : ""} ${isCorrect ? "correct" : ""} ${isWrong ? "wrong" : ""}`}
                        onClick={() => {
                          if (preview) return;
                          const val =
                            task.kind === "quiz" ? String(optIdx) : option;
                          const noteText =
                            task.kind === "quiz"
                              ? `Quiz: ${option} (${optIdx === correctIdx ? "Correct" : "Incorrect"})`
                              : `Poll: ${option}`;
                          onInteractiveAnswer?.(task.id, val, noteText);
                        }}
                      >
                        <span className="p-choice-letter">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{option}</span>
                      </button>
                    );
                  })}
                  {task.kind === "quiz" && selectedQuizIdx >= 0 && (
                    <p
                      className={`p-quiz-result ${selectedQuizIdx === correctIdx ? "ok" : "miss"}`}
                    >
                      {selectedQuizIdx === correctIdx
                        ? "Correct answer!"
                        : "Not quite — you can pick another option or continue."}
                    </p>
                  )}
                </div>
              )}

              {task.kind === "rating" && (
                <div className="p-rating-block">
                  <div
                    className="p-rating-row"
                    role="group"
                    aria-label={`Rating scale for step ${index + 1}`}
                  >
                    {Array.from({ length: scale }, (_, idx) => idx + 1).map(
                      (score) => {
                        const active = selectedAnswer === String(score);
                        return (
                          <button
                            key={score}
                            type="button"
                            disabled={preview}
                            aria-pressed={active}
                            className={`p-rating-btn ${active ? "active" : ""}`}
                            onClick={() => {
                              if (preview) return;
                              onInteractiveAnswer?.(
                                task.id,
                                String(score),
                                `Rating: ${score}/${scale}`,
                              );
                            }}
                          >
                            {score}
                          </button>
                        );
                      },
                    )}
                  </div>
                  {(cfg.lowLabel || cfg.highLabel) && (
                    <div className="p-rating-labels">
                      <span>{cfg.lowLabel || ""}</span>
                      <span>{cfg.highLabel || ""}</span>
                    </div>
                  )}
                </div>
              )}

              {task.kind === "proof" && (() => {
                const proofKind = cfg.proofKind || "url";
                const placeholder =
                  cfg.proofPlaceholder?.trim() ||
                  (proofKind === "tx_hash"
                    ? "0x... or Solana transaction signature"
                    : proofKind === "text"
                      ? "Enter confirmation ID or short proof"
                      : "https://... (screenshot or explorer link)");
                const trimmed = selectedAnswer.trim();
                const urlInvalid =
                  proofKind === "url" &&
                  trimmed.length > 0 &&
                  !/^https:\/\/[^\s]+$/i.test(trimmed);
                return (
                  <div className="p-proof-block">
                    <label className="p-proof-label">
                      <span>
                        {proofKind === "tx_hash"
                          ? "Transaction hash / signature"
                          : proofKind === "text"
                            ? "Proof reference"
                            : "Proof link (https://)"}
                      </span>
                      <input
                        type={proofKind === "url" ? "url" : "text"}
                        disabled={preview}
                        maxLength={500}
                        placeholder={placeholder}
                        value={selectedAnswer}
                        onChange={(e) => {
                          if (preview) return;
                          const val = e.target.value;
                          const clean = val.trim();
                          const isValid =
                            proofKind === "url"
                              ? /^https:\/\/[^\s]+$/i.test(clean)
                              : clean.length >= 2;
                          if (isValid) {
                            onInteractiveAnswer?.(
                              task.id,
                              val,
                              `Proof [${proofKind}]: ${clean}`,
                            );
                          } else {
                            onClearInteractive?.(task.id);
                            // Keep typed draft visible via interactiveAnswers without marking done
                            onNoteChange?.(task.id, val);
                          }
                        }}
                      />
                    </label>
                    {urlInvalid && (
                      <p className="p-quiz-result miss">
                        Enter a full link starting with https:// to complete this step.
                      </p>
                    )}
                  </div>
                );
              })()}

              {task.kind === "bug_report" && (() => {
                let bugState: {
                  mode: "report" | "none";
                  severity: "low" | "medium" | "high" | "critical";
                  details: string;
                  link: string;
                } = { mode: "report", severity: "medium", details: "", link: "" };
                if (selectedAnswer) {
                  try {
                    const p = JSON.parse(selectedAnswer);
                    if (p && typeof p === "object") {
                      bugState = {
                        mode: p.mode === "none" ? "none" : "report",
                        severity: ["low", "medium", "high", "critical"].includes(
                          p.severity,
                        )
                          ? p.severity
                          : "medium",
                        details: typeof p.details === "string" ? p.details : "",
                        link: typeof p.link === "string" ? p.link : "",
                      };
                    }
                  } catch {
                    /* ignore */
                  }
                }
                const updateBug = (next: typeof bugState) => {
                  if (preview) return;
                  const serialized = JSON.stringify(next);
                  if (next.mode === "none") {
                    onInteractiveAnswer?.(
                      task.id,
                      serialized,
                      "Bug report [none]: No issues encountered",
                    );
                    return;
                  }
                  const cleanDetails = next.details.trim();
                  const cleanLink = /^https:\/\/[^\s]+$/i.test(next.link.trim())
                    ? next.link.trim()
                    : "";
                  if (cleanDetails.length >= 3) {
                    onInteractiveAnswer?.(
                      task.id,
                      serialized,
                      `Bug report [${next.severity}]: ${cleanDetails}${cleanLink ? ` (Link: ${cleanLink})` : ""}`,
                    );
                  } else {
                    onClearInteractive?.(task.id);
                    onNoteChange?.(task.id, serialized);
                  }
                };
                return (
                  <div className="p-bug-block">
                    <div className="p-severity-row" role="group" aria-label="Bug severity">
                      {(["low", "medium", "high", "critical"] as const).map(
                        (sev) => (
                          <button
                            key={sev}
                            type="button"
                            disabled={preview}
                            aria-pressed={
                              bugState.mode === "report" &&
                              bugState.severity === sev
                            }
                            className={`p-severity-btn sev-${sev} ${bugState.mode === "report" && bugState.severity === sev ? "active" : ""}`}
                            onClick={() =>
                              updateBug({ ...bugState, mode: "report", severity: sev })
                            }
                          >
                            {sev}
                          </button>
                        ),
                      )}
                      <button
                        type="button"
                        disabled={preview}
                        aria-pressed={bugState.mode === "none"}
                        className={`p-severity-btn sev-none ${bugState.mode === "none" ? "active" : ""}`}
                        onClick={() =>
                          updateBug({ ...bugState, mode: "none" })
                        }
                      >
                        No bugs found
                      </button>
                    </div>
                    {bugState.mode === "report" && (
                      <div className="p-bug-fields">
                        <textarea
                          rows={2}
                          maxLength={1400}
                          disabled={preview}
                          placeholder="What happened? Include steps to reproduce and expected vs actual behavior..."
                          value={bugState.details}
                          onChange={(e) =>
                            updateBug({ ...bugState, details: e.target.value })
                          }
                        />
                        <input
                          type="url"
                          maxLength={350}
                          disabled={preview}
                          placeholder="Optional screenshot or page URL (https://...)"
                          value={bugState.link}
                          onChange={(e) =>
                            updateBug({ ...bugState, link: e.target.value })
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              <div
                className="p-outcome-group"
                role="group"
                aria-label={`Outcome for step ${index + 1}`}
              >
                {!isInteractive && (
                  <button
                    type="button"
                    disabled={preview}
                    aria-pressed={outcome === "done"}
                    className={`p-outcome-btn done ${outcome === "done" ? "active" : ""}`}
                    onClick={() => handleSelect(task.id, "done")}
                  >
                    <Check size={14} /> Done
                  </button>
                )}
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

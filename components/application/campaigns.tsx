"use client";
import { campaignTemplates } from "../../lib/application/campaign-templates";
import {
  CampaignBanner,
  CampaignCallout,
  CampaignFaq,
  CampaignIntro,
  CampaignQuickLinks,
  CampaignSteps,
  CampaignThankYou,
} from "./campaign-presentation";
import { CampaignThemeCustomizer } from "./campaign-theme-customizer";
import {
  campaignThemeStyle,
  normalizeCampaignTheme,
  type CampaignTheme,
} from "../../lib/application/campaign-theme";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  FileEdit,
  MessageSquare,
  Palette,
  Plus,
  SlidersHorizontal,
  Trash2,
  Globe,
} from "lucide-react";
import type {
  Campaign,
  CampaignSubmission,
  CampaignTask,
  Project,
} from "../../lib/application/data";
import {
  createCampaign,
  reviewCampaignSubmission,
  setCampaignStatus,
  updateCampaign,
} from "../../lib/application/actions";
import { ActionForm } from "./forms";
import { EmptyState } from "./ui";

type EditableTask = {
  kind: "learn" | "test" | "action" | "feedback";
  title: string;
  instruction: string;
  required: boolean;
};

export function CreateCampaignForm({
  workspaceId,
  projects,
}: {
  workspaceId: string;
  projects: Project[];
}) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [templateId, setTemplateId] = useState("onboarding");

  return (
    <ActionForm action={createCampaign} label="Create campaign draft">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <label>
        Project
        <select name="projectId" required>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Campaign title
        <input
          name="title"
          required
          minLength={2}
          maxLength={120}
          value={title}
          onChange={(e) => {
            const next = e.target.value;
            setTitle(next);
            if (!slugTouched) {
              setSlug(
                next
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                  .slice(0, 48),
              );
            }
          }}
          placeholder="Testnet feedback sprint"
        />
      </label>
      <label>
        Public campaign handle
        <input
          name="slug"
          required
          pattern="[a-z0-9][a-z0-9-]{1,47}"
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          placeholder="testnet-feedback-sprint"
        />
      </label>
      <fieldset className="a-template-picker">
        <legend>Start with a scenario</legend>
        <div className="a-template-grid">
          {campaignTemplates.map((template) => (
            <label
              key={template.id}
              className={`a-template-option ${templateId === template.id ? "selected" : ""}`}
            >
              <input
                type="radio"
                name="templateId"
                value={template.id}
                checked={templateId === template.id}
                onChange={() => setTemplateId(template.id)}
              />
              <strong>{template.title}</strong>
              <span>{template.description}</span>
              <small>
                {template.steps.length
                  ? `${template.steps.length} editable steps`
                  : "Your own structure"}
              </small>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Campaign goal
        <input
          name="goal"
          maxLength={500}
          placeholder="Help new users complete onboarding and share usability feedback"
        />
      </label>
      <label>
        Summary (optional for structured draft)
        <textarea
          name="summary"
          maxLength={2000}
          rows={3}
          placeholder="Leave blank to auto-compose from your project and saved knowledge titles."
        />
      </label>
      <p className="a-form-note">
        Your selected scenario creates an editable draft. Add clear instructions
        and review every step before publishing.
      </p>
    </ActionForm>
  );
}

export function CampaignEditor({
  workspaceId,
  workspaceSlug,
  workspaceName,
  workspaceLogoUrl,
  workspaceBrandKit,
  canManageBrandKit = false,
  projectName,
  campaign,
  initialTasks,
  submissions,
  canEdit,
  responsePage,
  responseStats,
  operations,
}: {
  workspaceId: string;
  workspaceSlug: string;
  workspaceName?: string;
  workspaceLogoUrl?: string | null;
  workspaceBrandKit?: Record<string, unknown> | null;
  canManageBrandKit?: boolean;
  projectName: string;
  campaign: Campaign;
  initialTasks: CampaignTask[];
  submissions: CampaignSubmission[];
  canEdit: boolean;
  responsePage: {
    status: string;
    page: number;
    pageSize: number;
    total: number;
  };
  responseStats: {
    total: number;
    new: number;
    reviewed: number;
    needs_followup: number;
  } | null;
  operations?: ReactNode;
}) {
  const [tasks, setTasks] = useState<EditableTask[]>(
    initialTasks.map((t) => ({
      kind: t.kind,
      title: t.title,
      instruction: t.instruction,
      required: t.required,
    })),
  );

  const [copy, setCopy] = useState({
    title: campaign.title,
    goal: campaign.goal,
    summary: campaign.summary,
  });
  const [activeTab, setActiveTab] = useState<
    "content" | "design" | "responses" | "operations"
  >("content");
  const [previewSize, setPreviewSize] = useState("desktop");
  const [previewScreen, setPreviewScreen] = useState<"page" | "thankyou">(
    "page",
  );
  const [theme, setTheme] = useState<CampaignTheme>(() => {
    const raw =
      campaign.theme_config && Object.keys(campaign.theme_config).length > 0
        ? campaign.theme_config
        : workspaceBrandKit;
    return normalizeCampaignTheme(raw);
  });
  const [dirty, setDirty] = useState(false);
  const publicPath = `/p/${workspaceSlug}/${campaign.published_slug || campaign.slug}`;
  const markDirty = () => setDirty(true);

  const updateTask = (index: number, patch: Partial<EditableTask>) => {
    markDirty();
    setTasks((prev) =>
      prev.map((task, idx) => (idx === index ? { ...task, ...patch } : task)),
    );
  };

  const moveTask = (index: number, direction: -1 | 1) => {
    markDirty();
    const target = index + direction;
    if (target < 0 || target >= tasks.length) return;
    setTasks((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeTask = (index: number) => {
    markDirty();
    setTasks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addTask = () => {
    markDirty();
    if (tasks.length >= 12) return;
    setTasks((prev) => [
      ...prev,
      {
        kind: "action",
        title: "",
        instruction: "",
        required: true,
      },
    ]);
  };

  return (
    <div className="a-campaign-layout">
      <section className="a-card a-campaign-status-bar">
        <div>
          <span className={`a-status-pill ${campaign.status}`}>
            {campaign.status}
          </span>
          <span className="a-small-badge">{projectName}</span>
          <span className="a-small-badge">
            {campaign.draft_source === "template"
              ? "Structured draft"
              : campaign.draft_source === "ai"
                ? "AI draft"
                : "Manual draft"}
          </span>
          <p className="a-campaign-url">
            <Globe size={14} />
            Public path: <code>{publicPath}</code>
          </p>
        </div>
        <div className="a-campaign-status-actions">
          {campaign.status === "published" && (
            <Link
              className="a-button secondary"
              href={publicPath}
              target="_blank"
            >
              Open public page <ArrowUpRight size={15} />
            </Link>
          )}
          {canEdit && (
            <ActionForm
              action={setCampaignStatus}
              submitDisabled={dirty}
              label={
                campaign.status === "published"
                  ? "Publish saved changes"
                  : "Publish campaign"
              }
              pendingLabel="Publishing…"
              className="a-inline-action"
            >
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="campaignId" value={campaign.id} />
              <input type="hidden" name="status" value="published" />
              {dirty && (
                <p className="a-form-note">
                  Save your edits before publishing. Publish uses the last saved
                  draft.
                </p>
              )}
            </ActionForm>
          )}
          {canEdit && campaign.status === "published" && (
            <ActionForm
              action={setCampaignStatus}
              label="Move to draft"
              pendingLabel="Updating…"
              className="a-inline-action"
            >
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="campaignId" value={campaign.id} />
              <input type="hidden" name="status" value="draft" />
            </ActionForm>
          )}
          {canEdit && campaign.status !== "archived" && (
            <ActionForm
              action={setCampaignStatus}
              label="Archive"
              pendingLabel="Archiving…"
              className="a-inline-action"
            >
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="campaignId" value={campaign.id} />
              <input type="hidden" name="status" value="archived" />
            </ActionForm>
          )}
        </div>
      </section>

      <nav className="a-studio-tabs" role="tablist" aria-label="Campaign workspace sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "content"}
          className={`a-studio-tab ${activeTab === "content" ? "active" : ""}`}
          onClick={() => setActiveTab("content")}
        >
          <FileEdit size={15} /> Content &amp; tasks
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "design"}
          className={`a-studio-tab ${activeTab === "design" ? "active" : ""}`}
          onClick={() => setActiveTab("design")}
        >
          <Palette size={15} /> Design &amp; themes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "responses"}
          className={`a-studio-tab ${activeTab === "responses" ? "active" : ""}`}
          onClick={() => setActiveTab("responses")}
        >
          <MessageSquare size={15} /> Responses
          <span className="a-studio-tab-count">
            {responseStats?.total ?? responsePage.total}
          </span>
        </button>
        {operations && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "operations"}
            className={`a-studio-tab ${activeTab === "operations" ? "active" : ""}`}
            onClick={() => setActiveTab("operations")}
          >
            <SlidersHorizontal size={15} /> Launch &amp; operations
          </button>
        )}
      </nav>

      {activeTab === "operations" && operations}

      {(activeTab === "content" || activeTab === "design") && (
      <div className="a-two-column a-studio-split">
        {activeTab === "design" ? (
          <CampaignThemeCustomizer
            workspaceId={workspaceId}
            campaignId={campaign.id}
            theme={theme}
            onChange={setTheme}
            workspaceBrandKit={workspaceBrandKit}
            canEdit={canEdit}
            canManageBrandKit={canManageBrandKit}
          />
        ) : (
        <section className="a-card">
          <div className="a-card-heading">
            <div>
              <h2>Campaign editor</h2>
              <p>
                Review copy, tasks, and public handle before publishing to
                participants.
              </p>
            </div>
          </div>
          {canEdit ? (
            <ActionForm
              action={updateCampaign}
              label="Save campaign"
              onSuccess={() => setDirty(false)}
            >
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="campaignId" value={campaign.id} />
              <input type="hidden" name="tasks" value={JSON.stringify(tasks)} />
              <p className="a-form-note">
                Saving updates your draft. The public page changes only when you
                publish.
              </p>
              <label>
                Title
                <input
                  name="title"
                  required
                  minLength={2}
                  maxLength={120}
                  value={copy.title}
                  onChange={(e) => {
                    markDirty();
                    setCopy({ ...copy, title: e.target.value });
                  }}
                />
              </label>
              <label>
                Public handle
                <input
                  name="slug"
                  required
                  pattern="[a-z0-9][a-z0-9-]{1,47}"
                  defaultValue={campaign.slug}
                  onChange={markDirty}
                />
              </label>
              <label>
                Goal
                <input
                  name="goal"
                  maxLength={500}
                  value={copy.goal}
                  onChange={(e) => {
                    markDirty();
                    setCopy({ ...copy, goal: e.target.value });
                  }}
                />
              </label>
              <label>
                Summary
                <textarea
                  name="summary"
                  maxLength={2000}
                  rows={4}
                  value={copy.summary}
                  onChange={(e) => {
                    markDirty();
                    setCopy({ ...copy, summary: e.target.value });
                  }}
                />
              </label>

              <div className="a-task-editor-head">
                <strong>Tasks ({tasks.length}/12)</strong>
                <button
                  type="button"
                  className="a-button secondary"
                  onClick={addTask}
                  disabled={tasks.length >= 12}
                >
                  <Plus size={14} /> Add task
                </button>
              </div>

              <div className="a-task-editor-list">
                {tasks.map((task, index) => (
                  <div className="a-task-editor-item" key={index}>
                    <div className="a-task-editor-top">
                      <span className="a-small-badge">Step {index + 1}</span>
                      <select
                        aria-label={`Step ${index + 1} type`}
                        value={task.kind}
                        onChange={(e) =>
                          updateTask(index, {
                            kind: e.target.value as EditableTask["kind"],
                          })
                        }
                      >
                        <option value="learn">Learn</option>
                        <option value="test">Test</option>
                        <option value="action">Action</option>
                        <option value="feedback">Feedback</option>
                      </select>
                      <label className="a-task-required">
                        <input
                          type="checkbox"
                          checked={task.required}
                          onChange={(e) =>
                            updateTask(index, { required: e.target.checked })
                          }
                        />
                        Required
                      </label>
                      <div className="a-task-controls">
                        <button
                          type="button"
                          className="a-icon-button"
                          aria-label={`Move step ${index + 1} up`}
                          onClick={() => moveTask(index, -1)}
                          disabled={index === 0}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="a-icon-button"
                          aria-label={`Move step ${index + 1} down`}
                          onClick={() => moveTask(index, 1)}
                          disabled={index === tasks.length - 1}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="a-icon-button"
                          aria-label={`Remove step ${index + 1}`}
                          onClick={() => removeTask(index)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <input
                      aria-label={`Step ${index + 1} title`}
                      placeholder="Task title"
                      required
                      minLength={2}
                      maxLength={120}
                      value={task.title}
                      onChange={(e) =>
                        updateTask(index, { title: e.target.value })
                      }
                    />
                    <textarea
                      aria-label={`Step ${index + 1} instruction`}
                      placeholder="Clear instruction for the participant"
                      rows={2}
                      maxLength={1000}
                      value={task.instruction}
                      onChange={(e) =>
                        updateTask(index, { instruction: e.target.value })
                      }
                    />
                  </div>
                ))}
              </div>
            </ActionForm>
          ) : (
            <div className="a-campaign-readonly">
              <p>{campaign.summary || "No summary yet."}</p>
              <ol>
                {tasks.map((t, i) => (
                  <li key={i}>
                    <strong>
                      [{t.kind}] {t.title}
                    </strong>
                    <p>{t.instruction}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
        )}

        <div className="a-campaign-side a-preview-sticky">
          <section className="a-card a-preview-card">
            <div className="a-card-heading">
              <div>
                <h2>Live preview</h2>
                <p>
                  Preview of your current edits. Participation is disabled here.
                </p>
              </div>
            </div>
            <div
              className="a-preview-controls"
              role="group"
              aria-label="Preview options"
            >
              {["desktop", "mobile"].map((size) => (
                <button
                  key={size}
                  type="button"
                  className="a-button secondary"
                  aria-pressed={previewSize === size}
                  onClick={() => setPreviewSize(size)}
                >
                  {size === "mobile" ? "Mobile" : "Desktop"}
                </button>
              ))}
              <button
                type="button"
                className="a-button secondary"
                aria-pressed={previewScreen === "page"}
                onClick={() => setPreviewScreen("page")}
              >
                Campaign page
              </button>
              <button
                type="button"
                className="a-button secondary"
                aria-pressed={previewScreen === "thankyou"}
                onClick={() => setPreviewScreen("thankyou")}
              >
                Thank-you screen
              </button>
            </div>
            <div
              className={`a-campaign-preview p-surface ${previewSize}`}
              style={campaignThemeStyle(theme)}
            >
              {(workspaceLogoUrl || workspaceName) && (
                <div className="p-pill" style={{ marginBottom: 14, display: "inline-flex", alignItems: "center", gap: 8 }}>
                  {workspaceLogoUrl && (
                    <img src={workspaceLogoUrl} width={22} height={22} alt="" />
                  )}
                  <span>
                    {workspaceName || workspaceSlug} · {projectName}
                  </span>
                </div>
              )}
              <CampaignBanner theme={theme} />
              <CampaignIntro {...copy} eyebrow={theme.eyebrow} />
              {previewScreen === "thankyou" ? (
                <CampaignThankYou theme={theme} preview />
              ) : (
                <>
                  <CampaignQuickLinks links={theme.quickLinks} preview />
                  <CampaignCallout
                    title={theme.calloutTitle}
                    body={theme.calloutBody}
                  />
                  <CampaignSteps
                    preview
                    tasks={tasks.map((task, index) => ({
                      ...task,
                      id: String(index),
                    }))}
                  />
                  <div className="p-feedback-card" style={{ marginTop: 18 }}>
                    <h2>Share your feedback</h2>
                    <p className="p-muted">
                      Participants can submit their observations on the
                      published page.
                    </p>
                  </div>
                  <CampaignFaq items={theme.faq} />
                </>
              )}
            </div>
          </section>
        </div>
      </div>
      )}

      {activeTab === "responses" && (
          <section className="a-card">
            <div className="a-card-heading">
              <div>
                <h2>Participant feedback</h2>
                <p>
                  {responsePage.total}{" "}
                  {responsePage.status === "all"
                    ? "responses"
                    : "matching responses"}
                  . Showing page {responsePage.page}.
                </p>
              </div>
            </div>
            {responseStats && (
              <dl className="a-response-stats">
                <div>
                  <dt>Total</dt>
                  <dd>{responseStats.total}</dd>
                </div>
                <div>
                  <dt>New</dt>
                  <dd>{responseStats.new}</dd>
                </div>
                <div>
                  <dt>Reviewed</dt>
                  <dd>{responseStats.reviewed}</dd>
                </div>
                <div>
                  <dt>Follow-up</dt>
                  <dd>{responseStats.needs_followup}</dd>
                </div>
              </dl>
            )}
            <form className="a-response-filter" method="get">
              <label>
                Filter responses
                <select
                  name="status"
                  aria-label="Filter responses"
                  defaultValue={responsePage.status}
                >
                  <option value="all">All responses</option>
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="needs_followup">Needs follow-up</option>
                </select>
              </label>
              <button className="a-button secondary" type="submit">
                Apply filter
              </button>
            </form>
            {canEdit && (
              <a
                className="a-button secondary"
                href={`/app/w/${workspaceId}/campaigns/${campaign.id}/export?status=${responsePage.status}`}
              >
                Export responses as CSV <ArrowUpRight size={14} />
              </a>
            )}
            {submissions.length ? (
              <div className="a-submission-list">
                {submissions.map((sub) => (
                  <article className="a-submission-item" key={sub.id}>
                    <div className="a-submission-head">
                      <strong>
                        {sub.participant_name || "Anonymous participant"}
                      </strong>
                      <span className="a-small-badge">
                        {sub.completed_task_ids.length} /{" "}
                        {sub.task_snapshot.length} done
                        {Object.values(sub.task_outcomes || {}).filter(
                          (o) => o === "stuck",
                        ).length > 0 &&
                          ` · ${
                            Object.values(sub.task_outcomes || {}).filter(
                              (o) => o === "stuck",
                            ).length
                          } stuck`}
                      </span>
                    </div>
                    {sub.participant_contact && (
                      <small className="a-submission-contact">
                        {sub.participant_contact}
                      </small>
                    )}
                    <p>{sub.feedback}</p>
                    {Object.entries(sub.task_responses || {}).length > 0 && (
                      <details>
                        <summary>Task notes and evidence</summary>
                        {Object.entries(sub.task_responses || {}).map(
                          ([id, answer]) => (
                            <div key={id}>
                              <strong>
                                {sub.task_snapshot.find(
                                  (task) => task.id === id,
                                )?.title || "Task response"}
                                {sub.task_outcomes?.[id] === "stuck"
                                  ? " (Got stuck)"
                                  : sub.task_outcomes?.[id] === "skipped"
                                    ? " (Skipped)"
                                    : ""}
                              </strong>
                              <p>{answer}</p>
                            </div>
                          ),
                        )}
                      </details>
                    )}

                    <small>
                      Published revision {sub.campaign_revision || "legacy"} |{" "}
                      {sub.review_status.replaceAll("_", " ")}
                    </small>
                    {canEdit && (
                      <ActionForm
                        action={reviewCampaignSubmission}
                        label="Save review"
                        className="a-inline-action"
                      >
                        <input
                          type="hidden"
                          name="workspaceId"
                          value={workspaceId}
                        />
                        <input
                          type="hidden"
                          name="submissionId"
                          value={sub.id}
                        />
                        <label>
                          Review status
                          <select
                            name="status"
                            aria-label="Review status"
                            defaultValue={sub.review_status}
                          >
                            <option value="new">New</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="needs_followup">
                              Needs follow-up
                            </option>
                          </select>
                        </label>
                      </ActionForm>
                    )}
                    <small>
                      {new Date(sub.created_at).toLocaleString("en-GB", {
                        timeZone: "UTC",
                      })}{" "}
                      UTC
                    </small>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title={
                  responsePage.status === "all"
                    ? "No participant responses yet"
                    : "No responses match this filter"
                }
                text={
                  campaign.status === "published"
                    ? "Share the public campaign link with testers to gather actions and feedback."
                    : "Publish this campaign when your tasks are ready to accept participant feedback."
                }
              />
            )}
            <nav className="a-response-pagination" aria-label="Response pages">
              {responsePage.page > 1 && (
                <Link
                  className="a-button secondary"
                  href={`?status=${responsePage.status}&page=${responsePage.page - 1}`}
                >
                  Previous responses
                </Link>
              )}
              {responsePage.page * responsePage.pageSize <
                responsePage.total && (
                <Link
                  className="a-button secondary"
                  href={`?status=${responsePage.status}&page=${responsePage.page + 1}`}
                >
                  Next responses
                </Link>
              )}
            </nav>
          </section>
      )}
    </div>
  );
}

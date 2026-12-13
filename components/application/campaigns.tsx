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
import { AiRefinePanel } from "./ai-refine-panel";
import { RichTextarea } from "./rich-text";
import {
  campaignThemeStyle,
  normalizeCampaignTheme,
  type CampaignTheme,
} from "../../lib/application/campaign-theme";
import { useEffect, useState, type ReactNode } from "react";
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
  Link2,
} from "lucide-react";
import type {
  CampaignDraft,
  CampaignTaskConfig,
  CampaignTaskKind,
  TaskLinkButton,
} from "../../lib/ai/provider";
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
  kind: CampaignTaskKind;
  title: string;
  instruction: string;
  required: boolean;
  config?: CampaignTaskConfig;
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
          maxLength={2000}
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
  aiEnabled = false,
  aiDisabledReason,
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
  aiEnabled?: boolean;
  aiDisabledReason?: "provider" | "plan" | "workspace";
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
      config: t.config || undefined,
    })),
  );

  const [copy, setCopy] = useState({
    title: campaign.title,
    goal: campaign.goal,
    summary: campaign.summary,
  });
  const [slug, setSlug] = useState(campaign.slug);
  const [activeTab, setActiveTab] = useState<
    "content" | "design" | "responses" | "operations"
  >("content");
  const [previewSize, setPreviewSize] = useState("desktop");
  const [previewScreen, setPreviewScreen] = useState<"page" | "thankyou">(
    "page",
  );
  const [bannerControlMode, setBannerControlMode] = useState<
    "sliders" | "preview"
  >("sliders");
  const [theme, setTheme] = useState<CampaignTheme>(() => {
    const raw =
      campaign.theme_config && Object.keys(campaign.theme_config).length > 0
        ? campaign.theme_config
        : workspaceBrandKit;
    return normalizeCampaignTheme(raw);
  });
  const [restoredLocalDraft, setRestoredLocalDraft] = useState(false);
  const [aiUndoSnapshot, setAiUndoSnapshot] = useState<{
    copy: typeof copy;
    tasks: EditableTask[];
  } | null>(null);
  const draftStorageKey = `actmodo.editorDraft.${workspaceId}.${campaign.id}`;

  const saveLocalDraft = (next: {
    copy?: typeof copy;
    tasks?: EditableTask[];
    theme?: CampaignTheme;
  }) => {
    try {
      const existingRaw = window.localStorage.getItem(draftStorageKey);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      window.localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          copy: next.copy ?? existing.copy ?? copy,
          tasks: next.tasks ?? existing.tasks ?? tasks,
          theme: next.theme ?? existing.theme ?? theme,
          savedAt: Date.now(),
        }),
      );
    } catch {
      /* Ignore storage quota/privacy restrictions. */
    }
  };

  const clearLocalDraft = () => {
    try {
      window.localStorage.removeItem(draftStorageKey);
    } catch {
      /* Ignore storage errors. */
    }
    setRestoredLocalDraft(false);
  };

  useEffect(() => {
    if (!canEdit) return;
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      let restored = false;
      if (parsed.copy && typeof parsed.copy === "object") {
        setCopy({
          title:
            typeof parsed.copy.title === "string"
              ? parsed.copy.title
              : campaign.title,
          goal:
            typeof parsed.copy.goal === "string"
              ? parsed.copy.goal
              : campaign.goal,
          summary:
            typeof parsed.copy.summary === "string"
              ? parsed.copy.summary
              : campaign.summary,
        });
        restored = true;
      }
      if (Array.isArray(parsed.tasks)) {
        setTasks(parsed.tasks);
        restored = true;
      }
      if (parsed.theme && typeof parsed.theme === "object") {
        setTheme(normalizeCampaignTheme(parsed.theme));
        restored = true;
      }
      if (restored) setRestoredLocalDraft(true);
    } catch {
      /* Ignore malformed local draft. */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorageKey, canEdit]);

  const handleThemeChange = (next: CampaignTheme) => {
    setTheme(next);
    saveLocalDraft({ theme: next });
  };

  const handleCopyChange = (next: typeof copy) => {
    setCopy(next);
    saveLocalDraft({ copy: next });
  };

  const handleTasksChange = (updater: (prev: EditableTask[]) => EditableTask[]) => {
    setTasks((prev) => {
      const next = updater(prev);
      saveLocalDraft({ tasks: next });
      return next;
    });
  };

  const discardLocalDraft = () => {
    clearLocalDraft();
    setCopy({
      title: campaign.title,
      goal: campaign.goal,
      summary: campaign.summary,
    });
    setSlug(campaign.slug);
    setTasks(
      initialTasks.map((t) => ({
        kind: t.kind,
        title: t.title,
        instruction: t.instruction,
        required: t.required,
        config: t.config || undefined,
      })),
    );
    const rawTheme =
      campaign.theme_config && Object.keys(campaign.theme_config).length > 0
        ? campaign.theme_config
        : workspaceBrandKit;
    setTheme(normalizeCampaignTheme(rawTheme));
  };
  const publicPath = `/p/${workspaceSlug}/${campaign.published_slug || campaign.slug}`;

  const updateTask = (index: number, patch: Partial<EditableTask>) => {
    handleTasksChange((prev) =>
      prev.map((task, idx) => (idx === index ? { ...task, ...patch } : task)),
    );
  };

  const moveTask = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= tasks.length) return;
    handleTasksChange((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeTask = (index: number) => {
    handleTasksChange((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addTask = () => {
    if (tasks.length >= 25) return;
    handleTasksChange((prev) => [
      ...prev,
      {
        kind: "action",
        title: "",
        instruction: "",
        required: true,
      },
    ]);
  };

  const sanitizedTasksForSubmit = tasks.map((task) => {
    if (!task.config?.links) return task;
    const validLinks = task.config.links.filter(
      (l) => l.label.trim() && l.url.trim() && l.url.trim() !== "https://",
    );
    const nextConfig: CampaignTaskConfig = {
      ...task.config,
      ...(validLinks.length ? { links: validLinks } : { links: undefined }),
    };
    const hasAnyConfig = Object.values(nextConfig).some((v) => v !== undefined);
    return { ...task, config: hasAnyConfig ? nextConfig : undefined };
  });

  const applyRefinedDraft = (draft: CampaignDraft) => {
    setAiUndoSnapshot({ copy, tasks });
    const nextCopy = {
      ...copy,
      title: draft.title || copy.title,
      summary: draft.description || copy.summary,
    };
    const nextTasks: EditableTask[] = draft.tasks.map((t, idx) => {
      const prevLinks = tasks[idx]?.config?.links;
      const mergedConfig: CampaignTaskConfig | undefined =
        t.config || prevLinks?.length
          ? {
              ...(t.config || {}),
              ...(prevLinks?.length ? { links: prevLinks } : {}),
            }
          : undefined;
      return {
        kind: t.kind,
        title: t.title,
        instruction: t.instruction,
        required: t.required,
        config: mergedConfig,
      };
    });
    setCopy(nextCopy);
    setTasks(nextTasks);
    saveLocalDraft({ copy: nextCopy, tasks: nextTasks });
  };

  const canonicalTask = (t: {
    kind: string;
    title: string;
    instruction: string;
    required: boolean;
    config?: Record<string, unknown> | null;
  }) => {
    const cleanCfg =
      t.config && typeof t.config === "object"
        ? Object.fromEntries(
            Object.entries(t.config)
              .filter(([, v]) => v !== undefined)
              .sort(([a], [b]) => a.localeCompare(b)),
          )
        : {};
    return {
      kind: t.kind,
      title: t.title.trim(),
      instruction: t.instruction.trim(),
      required: Boolean(t.required),
      config: Object.keys(cleanCfg).length ? cleanCfg : null,
    };
  };

  const contentDirty =
    copy.title.trim() !== campaign.title.trim() ||
    copy.goal.trim() !== campaign.goal.trim() ||
    copy.summary.trim() !== campaign.summary.trim() ||
    slug.trim() !== campaign.slug.trim() ||
    JSON.stringify(sanitizedTasksForSubmit.map(canonicalTask)) !==
      JSON.stringify(initialTasks.map(canonicalTask));

  const savedTheme = normalizeCampaignTheme(
    campaign.theme_config && Object.keys(campaign.theme_config).length > 0
      ? campaign.theme_config
      : workspaceBrandKit,
  );
  const designDirty =
    JSON.stringify(normalizeCampaignTheme(theme)) !==
    JSON.stringify(savedTheme);
  const hasUnsavedChanges = contentDirty || designDirty;

  const undoRefinedDraft = () => {
    if (!aiUndoSnapshot) return;
    setCopy(aiUndoSnapshot.copy);
    setTasks(aiUndoSnapshot.tasks);
    saveLocalDraft({
      copy: aiUndoSnapshot.copy,
      tasks: aiUndoSnapshot.tasks,
    });
    setAiUndoSnapshot(null);
  };

  const moveTaskLink = (
    taskIndex: number,
    linkIndex: number,
    delta: -1 | 1,
  ) => {
    const links = tasks[taskIndex]?.config?.links || [];
    const target = linkIndex + delta;
    if (target < 0 || target >= links.length) return;
    const next = [...links];
    const [moved] = next.splice(linkIndex, 1);
    next.splice(target, 0, moved);
    updateTask(taskIndex, {
      config: { ...tasks[taskIndex].config, links: next },
    });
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
              submitDisabled={hasUnsavedChanges}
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
              {hasUnsavedChanges && (
                <p className="a-form-note">
                  {contentDirty
                    ? "Unsaved edits in Content & tasks. Save campaign before publishing."
                    : "Unsaved edits in Design & themes. Save page design before publishing."}{" "}
                  {contentDirty && activeTab !== "content" && (
                    <button
                      type="button"
                      className="a-text-link"
                      style={{ border: 0, background: "none", padding: 0, cursor: "pointer", textDecoration: "underline", fontWeight: 600 }}
                      onClick={() => setActiveTab("content")}
                    >
                      Go to Content &amp; tasks
                    </button>
                  )}
                  {!contentDirty && designDirty && activeTab !== "design" && (
                    <button
                      type="button"
                      className="a-text-link"
                      style={{ border: 0, background: "none", padding: 0, cursor: "pointer", textDecoration: "underline", fontWeight: 600 }}
                      onClick={() => setActiveTab("design")}
                    >
                      Go to Design &amp; themes
                    </button>
                  )}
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

      {restoredLocalDraft && (
        <div className="a-card" role="status" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 18px", borderColor: "#9dc24a", background: "#f5f9eb" }}>
          <span style={{ fontSize: 13 }}>
            Restored your unsaved local draft changes (content &amp; design).
            Click <strong>Save campaign</strong> or{" "}
            <strong>Save page design</strong> to keep them.
          </span>
          <button
            type="button"
            className="a-button secondary"
            onClick={discardLocalDraft}
          >
            Discard local draft
          </button>
        </div>
      )}

      {activeTab === "operations" && operations}

      {(activeTab === "content" || activeTab === "design") && (
      <div className="a-two-column a-studio-split">
        {activeTab === "design" ? (
          <CampaignThemeCustomizer
            workspaceId={workspaceId}
            campaignId={campaign.id}
            theme={theme}
            onChange={handleThemeChange}
            onSaved={() => {
              if (!contentDirty) clearLocalDraft();
            }}
            workspaceBrandKit={workspaceBrandKit}
            canEdit={canEdit}
            canManageBrandKit={canManageBrandKit}
            bannerControlMode={bannerControlMode}
            onBannerControlModeChange={setBannerControlMode}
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
            <>
              <AiRefinePanel
                workspaceId={workspaceId}
                campaignId={campaign.id}
                title={copy.title}
                goal={copy.goal}
                summary={copy.summary}
                tasksJson={JSON.stringify(sanitizedTasksForSubmit)}
                aiEnabled={aiEnabled}
                aiDisabledReason={aiDisabledReason}
                canUndo={Boolean(aiUndoSnapshot)}
                onApplyDraft={applyRefinedDraft}
                onUndo={undoRefinedDraft}
              />
              <ActionForm
                action={updateCampaign}
                label="Save campaign"
                onSuccess={() => {
                  setAiUndoSnapshot(null);
                  if (!designDirty) clearLocalDraft();
                }}
              >
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="campaignId" value={campaign.id} />
              <input
                type="hidden"
                name="tasks"
                value={JSON.stringify(sanitizedTasksForSubmit)}
              />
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
                    handleCopyChange({ ...copy, title: e.target.value });
                  }}
                />
              </label>
              <label>
                Public handle
                <input
                  name="slug"
                  required
                  pattern="[a-z0-9][a-z0-9-]{1,47}"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </label>
              <label>
                Internal goal / AI brief
                <textarea
                  name="goal"
                  rows={3}
                  maxLength={2000}
                  value={copy.goal}
                  onChange={(e) => {
                    handleCopyChange({ ...copy, goal: e.target.value });
                  }}
                />
              </label>
              <div className="a-field-group">
                <span className="a-field-label">Summary</span>
                <RichTextarea
                  name="summary"
                  ariaLabel="Campaign summary"
                  placeholder="Short participant-facing introduction (supports bold, italic, code & links)"
                  maxLength={2000}
                  rows={3}
                  value={copy.summary}
                  onChange={(next) => {
                    handleCopyChange({ ...copy, summary: next });
                  }}
                />
              </div>

              <div className="a-task-editor-head">
                <strong>Tasks ({tasks.length}/25)</strong>
                <button
                  type="button"
                  className="a-button secondary"
                  onClick={addTask}
                  disabled={tasks.length >= 25}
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
                        onChange={(e) => {
                          const nextKind = e.target.value as CampaignTaskKind;
                          const preservedLinks = task.config?.links;
                          let nextConfig: CampaignTaskConfig | undefined =
                            task.config;
                          if (nextKind === "quiz" || nextKind === "poll") {
                            const existing = task.config?.options;
                            nextConfig = {
                              options:
                                existing && existing.length >= 2
                                  ? existing
                                  : ["Option A", "Option B"],
                              ...(nextKind === "quiz"
                                ? {
                                    correctOptionIndex:
                                      task.config?.correctOptionIndex ?? 0,
                                  }
                                : {}),
                              ...(preservedLinks?.length
                                ? { links: preservedLinks }
                                : {}),
                            };
                          } else if (nextKind === "rating") {
                            nextConfig = {
                              scale: task.config?.scale ?? 5,
                              lowLabel: task.config?.lowLabel ?? "Needs work",
                              highLabel: task.config?.highLabel ?? "Excellent",
                              ...(preservedLinks?.length
                                ? { links: preservedLinks }
                                : {}),
                            };
                          } else if (nextKind === "proof") {
                            nextConfig = {
                              proofKind: task.config?.proofKind ?? "url",
                              proofPlaceholder:
                                task.config?.proofPlaceholder ??
                                "https://... (screenshot or transaction link)",
                              ...(preservedLinks?.length
                                ? { links: preservedLinks }
                                : {}),
                            };
                          } else {
                            nextConfig = preservedLinks?.length
                              ? { links: preservedLinks }
                              : undefined;
                          }
                          updateTask(index, {
                            kind: nextKind,
                            config: nextConfig,
                          });
                        }}
                      >
                        <option value="learn">Learn</option>
                        <option value="test">Test</option>
                        <option value="action">Action</option>
                        <option value="feedback">Feedback</option>
                        <option value="quiz">Quiz (auto-check)</option>
                        <option value="poll">Poll (vote)</option>
                        <option value="rating">Rating (scale)</option>
                        <option value="proof">Proof of action</option>
                        <option value="bug_report">Bug report</option>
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
                    <RichTextarea
                      ariaLabel={`Step ${index + 1} instruction`}
                      placeholder={
                        task.kind === "quiz"
                          ? "Question or context for this quiz"
                          : task.kind === "poll"
                            ? "Prompt or question for voters"
                            : task.kind === "rating"
                              ? "What should participants rate?"
                              : "Clear instruction for the participant"
                      }
                      rows={2}
                      maxLength={1000}
                      value={task.instruction}
                      onChange={(next) =>
                        updateTask(index, { instruction: next })
                      }
                    />
                    {(task.kind === "quiz" || task.kind === "poll") && (
                      <div className="a-block-config">
                        <div className="a-theme-subhead">
                          <small>
                            {task.kind === "quiz"
                              ? "Answer options (select the correct one)"
                              : "Poll choices (2–6 options)"}
                          </small>
                          {(task.config?.options?.length || 0) < 6 && (
                            <button
                              type="button"
                              className="a-button secondary"
                              onClick={() => {
                                const opts = task.config?.options || [
                                  "Option A",
                                  "Option B",
                                ];
                                updateTask(index, {
                                  config: {
                                    ...task.config,
                                    options: [
                                      ...opts,
                                      `Option ${String.fromCharCode(65 + opts.length)}`,
                                    ],
                                  },
                                });
                              }}
                            >
                              <Plus size={12} /> Option
                            </button>
                          )}
                        </div>
                        {(task.config?.options || ["Option A", "Option B"]).map(
                          (opt, optIdx, arr) => (
                            <div className="a-theme-row" key={optIdx}>
                              {task.kind === "quiz" && (
                                <input
                                  type="radio"
                                  name={`quiz-correct-${index}`}
                                  aria-label={`Mark option ${optIdx + 1} as correct`}
                                  checked={
                                    (task.config?.correctOptionIndex ?? 0) ===
                                    optIdx
                                  }
                                  onChange={() =>
                                    updateTask(index, {
                                      config: {
                                        ...task.config,
                                        options: arr,
                                        correctOptionIndex: optIdx,
                                      },
                                    })
                                  }
                                />
                              )}
                              <input
                                maxLength={120}
                                value={opt}
                                placeholder={`Option ${optIdx + 1}`}
                                onChange={(e) =>
                                  updateTask(index, {
                                    config: {
                                      ...task.config,
                                      options: arr.map((v, i) =>
                                        i === optIdx ? e.target.value : v,
                                      ),
                                    },
                                  })
                                }
                              />
                              {arr.length > 2 && (
                                <button
                                  type="button"
                                  className="a-icon-btn"
                                  aria-label="Remove option"
                                  onClick={() => {
                                    const nextOpts = arr.filter(
                                      (_, i) => i !== optIdx,
                                    );
                                    const curCorrect =
                                      task.config?.correctOptionIndex ?? 0;
                                    updateTask(index, {
                                      config: {
                                        ...task.config,
                                        options: nextOpts,
                                        ...(task.kind === "quiz"
                                          ? {
                                              correctOptionIndex: Math.min(
                                                curCorrect,
                                                nextOpts.length - 1,
                                              ),
                                            }
                                          : {}),
                                      },
                                    });
                                  }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    )}
                    {task.kind === "rating" && (
                      <div className="a-block-config">
                        <div className="a-theme-row">
                          <select
                            aria-label={`Step ${index + 1} rating scale`}
                            value={task.config?.scale ?? 5}
                            onChange={(e) =>
                              updateTask(index, {
                                config: {
                                  ...task.config,
                                  scale: Number(e.target.value) === 10 ? 10 : 5,
                                },
                              })
                            }
                          >
                            <option value={5}>1 to 5 scale</option>
                            <option value={10}>1 to 10 scale</option>
                          </select>
                          <input
                            maxLength={40}
                            placeholder="Low label (e.g. Confusing)"
                            value={task.config?.lowLabel || ""}
                            onChange={(e) =>
                              updateTask(index, {
                                config: {
                                  ...task.config,
                                  scale: task.config?.scale ?? 5,
                                  lowLabel: e.target.value,
                                },
                              })
                            }
                          />
                          <input
                            maxLength={40}
                            placeholder="High label (e.g. Super clear)"
                            value={task.config?.highLabel || ""}
                            onChange={(e) =>
                              updateTask(index, {
                                config: {
                                  ...task.config,
                                  scale: task.config?.scale ?? 5,
                                  highLabel: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    )}
                    {task.kind === "proof" && (
                      <div className="a-block-config">
                        <small>Proof of action input</small>
                        <div className="a-theme-row">
                          <select
                            aria-label={`Step ${index + 1} proof type`}
                            value={task.config?.proofKind ?? "url"}
                            onChange={(e) =>
                              updateTask(index, {
                                config: {
                                  ...task.config,
                                  proofKind: e.target.value as
                                    | "url"
                                    | "tx_hash"
                                    | "text",
                                },
                              })
                            }
                          >
                            <option value="url">
                              HTTPS URL (link / screenshot)
                            </option>
                            <option value="tx_hash">
                              Transaction hash (0x / tx signature)
                            </option>
                            <option value="text">
                              Short text / confirmation ID
                            </option>
                          </select>
                          <input
                            maxLength={120}
                            placeholder="Placeholder for participants"
                            value={task.config?.proofPlaceholder || ""}
                            onChange={(e) =>
                              updateTask(index, {
                                config: {
                                  ...task.config,
                                  proofKind: task.config?.proofKind ?? "url",
                                  proofPlaceholder: e.target.value,
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    )}
                    {task.kind === "bug_report" && (
                      <div className="a-block-config">
                        <small>
                          Structured bug report: participants pick severity
                          (Low / Medium / High / Critical), describe repro
                          steps, add an optional HTTPS link, or mark “No bugs
                          found”.
                        </small>
                      </div>
                    )}
                    <div className="a-task-links-editor">
                      <div className="a-theme-subhead">
                        <small>
                          Action buttons ({task.config?.links?.length || 0}/10)
                        </small>
                        {(task.config?.links?.length || 0) < 10 && (
                          <button
                            type="button"
                            className="a-button secondary"
                            onClick={() => {
                              const current: TaskLinkButton[] =
                                task.config?.links || [];
                              updateTask(index, {
                                config: {
                                  ...task.config,
                                  links: [
                                    ...current,
                                    {
                                      label: "Open link",
                                      url: "https://",
                                      newTab: true,
                                      style: "secondary",
                                    },
                                  ],
                                },
                              });
                            }}
                          >
                            <Link2 size={12} /> Add button / link
                          </button>
                        )}
                      </div>
                      {(task.config?.links || []).map((btn, btnIdx, arr) => (
                        <div className="a-task-link-row" key={btnIdx}>
                          <div className="a-task-link-fields">
                            <input
                              maxLength={60}
                              placeholder="Button label (e.g. Open website)"
                              value={btn.label}
                              onChange={(e) =>
                                updateTask(index, {
                                  config: {
                                    ...task.config,
                                    links: arr.map((item, i) =>
                                      i === btnIdx
                                        ? { ...item, label: e.target.value }
                                        : item,
                                    ),
                                  },
                                })
                              }
                            />
                            <input
                              type="url"
                              maxLength={500}
                              placeholder="https://..."
                              value={btn.url}
                              onChange={(e) =>
                                updateTask(index, {
                                  config: {
                                    ...task.config,
                                    links: arr.map((item, i) =>
                                      i === btnIdx
                                        ? { ...item, url: e.target.value }
                                        : item,
                                    ),
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="a-task-link-opts">
                            <select
                              aria-label="Button style"
                              value={btn.style || "secondary"}
                              onChange={(e) =>
                                updateTask(index, {
                                  config: {
                                    ...task.config,
                                    links: arr.map((item, i) =>
                                      i === btnIdx
                                        ? {
                                            ...item,
                                            style:
                                              e.target.value === "primary"
                                                ? "primary"
                                                : "secondary",
                                          }
                                        : item,
                                    ),
                                  },
                                })
                              }
                            >
                              <option value="secondary">Secondary</option>
                              <option value="primary">Primary (accent)</option>
                            </select>
                            <label className="a-task-link-check">
                              <input
                                type="checkbox"
                                checked={btn.newTab !== false}
                                onChange={(e) =>
                                  updateTask(index, {
                                    config: {
                                      ...task.config,
                                      links: arr.map((item, i) =>
                                        i === btnIdx
                                          ? {
                                              ...item,
                                              newTab: e.target.checked,
                                            }
                                          : item,
                                      ),
                                    },
                                  })
                                }
                              />
                              New tab
                            </label>
                            <div className="a-theme-row-actions">
                              <button
                                type="button"
                                className="a-icon-button"
                                aria-label="Move button up"
                                disabled={btnIdx === 0}
                                onClick={() => moveTaskLink(index, btnIdx, -1)}
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                className="a-icon-button"
                                aria-label="Move button down"
                                disabled={btnIdx === arr.length - 1}
                                onClick={() => moveTaskLink(index, btnIdx, 1)}
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                className="a-icon-button"
                                aria-label="Remove button"
                                onClick={() =>
                                  updateTask(index, {
                                    config: {
                                      ...task.config,
                                      links: arr.filter((_, i) => i !== btnIdx),
                                    },
                                  })
                                }
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </ActionForm>
            </>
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
              <CampaignBanner
                theme={theme}
                editable={
                  canEdit &&
                  activeTab === "design" &&
                  bannerControlMode === "preview"
                }
                onAdjust={(patch) => handleThemeChange({ ...theme, ...patch })}
              />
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

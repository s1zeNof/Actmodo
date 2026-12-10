import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  FolderKanban,
  Sparkles,
  Users,
  BookOpen,
  Circle,
} from "lucide-react";
import type { Project, Event } from "../../lib/application/data";
import { PageTitle, EmptyState } from "./ui";
export function Dashboard({
  workspaceId,
  workspaceName,
  projects,
  sourceCount,
  memberCount,
  events,
  preview = false,
  campaignSummary,
  aiEnabled = false,
}: {
  workspaceId: string;
  workspaceName: string;
  projects: Project[];
  sourceCount: number;
  memberCount: number;
  events: Event[];
  preview?: boolean;
  aiEnabled?: boolean;
  campaignSummary?: {
    total: number;
    published: number;
    responses: number | null;
  };
}) {
  const base = `/app/w/${workspaceId}`;
  const steps = [
    {
      title: "Create your workspace",
      text: "Give your team a shared place to build.",
      done: !preview,
      href: "/app/onboarding",
    },
    {
      title: "Set up your first project",
      text: "Connect the product behind your community.",
      done: projects.length > 0,
      href: `${base}/projects`,
    },
    {
      title: "Add your project knowledge",
      text: "Bring the context that makes your work yours.",
      done: sourceCount > 0,
      href: `${base}/knowledge`,
    },
    {
      title: "Create a campaign",
      text: "Choose a scenario and shape your participant flow.",
      done: (campaignSummary?.total || 0) > 0,
      href: `${base}/campaigns`,
    },
    {
      title: "Publish your first campaign",
      text: "Review the saved draft and share a public participation link.",
      done: (campaignSummary?.published || 0) > 0,
      href: `${base}/campaigns`,
    },
  ];
  return (
    <>
      <PageTitle
        eyebrow="Your next chapter"
        title="A clear space. A little momentum."
        description={
          preview
            ? "An empty workspace layout, ready for a real project when Supabase is connected."
            : `Welcome to ${workspaceName}. Build a foundation your whole team can act on.`
        }
        action={
          preview ? (
            <button className="a-button" disabled>
              Create project <ArrowUpRight size={16} />
            </button>
          ) : (
            <Link className="a-button" href={`${base}/projects#new-project`}>
              Create project <ArrowUpRight size={16} />
            </Link>
          )
        }
      />
      <section className="a-getting-started">
        <div>
          <span className="a-eyebrow">Start with the essentials</span>
          <h2>From an idea to your first next step.</h2>
          <p>
            Your workspace and project context come first.
            <br />
            Build campaign drafts from your project context and publish when
            ready.
          </p>
          <span className="a-progress-caption">
            {steps.filter((s) => s.done).length} of {steps.length} launch steps
            complete
          </span>
          <div className="a-progress-track">
            <i
              style={{
                width: `${(steps.filter((s) => s.done).length / steps.length) * 100}%`,
              }}
            />
          </div>
        </div>
        <div className="a-checklist">
          {steps.map((step, index) => (
            <div className={step.done ? "done" : ""} key={step.title}>
              <span className="a-step-icon">
                {step.done ? <Check size={17} /> : index + 1}
              </span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
              {!step.done && !preview && (
                <Link href={step.href} aria-label={step.title}>
                  <ArrowRight size={17} />
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>
      <div className="a-stat-grid">
        {[
          {
            icon: FolderKanban,
            title: "Projects",
            value: projects.length,
            text: "A home for each product",
          },
          {
            icon: BookOpen,
            title: "Knowledge sources",
            value: sourceCount,
            text: "Context saved by your team",
          },
          {
            icon: Users,
            title: "Workspace members",
            value: memberCount,
            text: preview
              ? "No connected workspace"
              : "People with workspace access",
          },
          {
            icon: FileText,
            title: "Published campaigns",
            value: campaignSummary?.published ?? 0,
            text: "Live participant experiences",
          },
          {
            icon: Check,
            title: "Participant responses",
            value:
              campaignSummary?.responses ?? (preview ? 0 : "Setup required"),
            text: "Self-reported actions and feedback",
          },
          {
            icon: Sparkles,
            title: "AI generation",
            value: aiEnabled ? "Ready to draft" : "Not enabled",
            text: aiEnabled
              ? "Uses the approved workspace allowance"
              : "No AI requests are sent",
          },
        ].map(({ icon: Icon, title, value, text }) => (
          <article key={title} className="a-stat">
            <span>
              <Icon size={17} />
              {title}
            </span>
            <strong>{value}</strong>
            <small>{text}</small>
          </article>
        ))}
      </div>
      <div className="a-dashboard-grid">
        <section className="a-card">
          <div className="a-card-heading">
            <div>
              <h2>Your projects</h2>
              <p>Every great community starts with a product.</p>
            </div>
            {!preview && (
              <Link className="a-text-link" href={`${base}/projects`}>
                View all <ArrowUpRight size={14} />
              </Link>
            )}
          </div>
          {projects.length ? (
            <div className="a-project-list">
              {projects.map((project) => (
                <Link href={`${base}/projects/${project.id}`} key={project.id}>
                  <span className="a-project-avatar">
                    {project.name.slice(0, 1)}
                  </span>
                  <div>
                    <strong>{project.name}</strong>
                    <p>
                      {project.description || "Ready for your project context."}
                    </p>
                  </div>
                  <ArrowUpRight size={16} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Your first project starts here"
              text={
                preview
                  ? "Connect Supabase and sign in with an approved account to create real workspaces and projects."
                  : "Create a project and bring your product knowledge into one place."
              }
            />
          )}
        </section>
        <section className="a-card a-activity-card">
          <div className="a-card-heading">
            <div>
              <h2>Workspace activity</h2>
              <p>Small actions, a shared history.</p>
            </div>
            <Circle size={14} />
          </div>
          {events.length ? (
            <div className="a-activity-list">
              {events.map((event) => (
                <div key={event.id}>
                  <span>
                    <FileText size={14} />
                  </span>
                  <div>
                    <strong>{event.event_type.replaceAll(".", " ")}</strong>
                    <small>
                      {new Date(event.created_at).toLocaleString("en-GB", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}{" "}
                      UTC
                    </small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="a-activity-empty">
              <Circle size={28} />
              <p>
                Your workspace story will appear here as your team takes action.
              </p>
            </div>
          )}
        </section>
      </div>
      <section className="a-vision-strip">
        <span className="a-symbol">
          <Sparkles size={23} />
        </span>
        <div>
          <span className="a-small-badge">In development</span>
          <h3>Your context. An AI head start.</h3>
          <p>
            Campaign generation will build on the knowledge you add today. It is
            not available in this foundation release.
          </p>
        </div>
        <span className="a-vision-tag">Activate. Create. Transform.</span>
      </section>
    </>
  );
}

import type { CampaignDraft } from "../../lib/ai/provider";
export function CampaignIntro({
  title,
  goal,
  summary,
}: {
  title: string;
  goal: string;
  summary: string;
}) {
  return (
    <section className="p-hero">
      <span className="p-eyebrow">Community campaign</span>
      <h1>{title || "Your campaign title"}</h1>
      {goal && <p className="p-goal">{goal}</p>}
      {summary && <p className="p-summary">{summary}</p>}
    </section>
  );
}
type Task = CampaignDraft["tasks"][number] & { id: string };
export function CampaignSteps({
  tasks,
  completed = [],
  onToggle,
  preview = false,
}: {
  tasks: Task[];
  completed?: string[];
  onToggle?: (id: string) => void;
  preview?: boolean;
}) {
  return (
    <div className="p-task-list">
      <h2>Campaign steps</h2>
      <p className="p-muted">
        Check each step as you complete it, then leave your feedback below.
      </p>
      {tasks.length === 0 && (
        <p className="p-muted">Add a task to see it here.</p>
      )}
      {tasks.map((task, index) => (
        <label
          key={task.id}
          className={`p-task-card ${completed.includes(task.id) ? "done" : ""}`}
        >
          <input
            type="checkbox"
            name="completedTaskIds"
            value={task.id}
            checked={completed.includes(task.id)}
            disabled={preview}
            onChange={() => onToggle?.(task.id)}
          />
          <div>
            <div className="p-task-meta">
              <span className="p-badge">{task.kind}</span>
              <span>Step {index + 1}</span>
              {task.required && <span className="p-required">Required</span>}
            </div>
            <strong>{task.title || "Untitled step"}</strong>
            {task.instruction && <p>{task.instruction}</p>}
          </div>
        </label>
      ))}
    </div>
  );
}

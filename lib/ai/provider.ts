import { aiConfiguration, httpCampaignProvider } from "./http-provider";
export interface CampaignBrief {
  projectId: string;
  goal: string;
  context: string[];
  currentDraft?: {
    title: string;
    summary: string;
    tasks: {
      kind: CampaignTaskKind;
      title: string;
      instruction: string;
      required: boolean;
      config?: CampaignTaskConfig;
    }[];
  };
  refinementInstruction?: string;
}
export type CampaignTaskKind =
  | "learn"
  | "test"
  | "action"
  | "feedback"
  | "quiz"
  | "poll"
  | "rating"
  | "proof"
  | "bug_report";

export type TaskLinkButton = {
  label: string;
  url: string;
  newTab?: boolean;
  style?: "primary" | "secondary";
};

export type CampaignTaskConfig = {
  options?: string[];
  correctOptionIndex?: number;
  scale?: 5 | 10;
  lowLabel?: string;
  highLabel?: string;
  proofKind?: "url" | "tx_hash" | "text";
  proofPlaceholder?: string;
  links?: TaskLinkButton[];
};

export interface CampaignDraft {
  title: string;
  description: string;
  tasks: {
    kind: CampaignTaskKind;
    title: string;
    instruction: string;
    required: boolean;
    config?: CampaignTaskConfig;
  }[];
}
export interface CampaignProvider {
  readonly id: string;
  generateDraft(
    brief: CampaignBrief,
    signal: AbortSignal,
  ): Promise<CampaignDraft>;
}
export class AiUnavailableError extends Error {
  constructor() {
    super("AI generation is not enabled in Early Access yet.");
  }
}
export function getCampaignProvider(
  env: Record<string, string | undefined> = process.env,
  fetcher: typeof fetch = fetch,
): CampaignProvider {
  const config = aiConfiguration(env);
  // Default stays closed. Actions must additionally reserve an approved workspace allowance.
  if (!config.enabled) throw new AiUnavailableError();
  return httpCampaignProvider(config, fetcher);
}

/** Deterministic structured draft built locally from saved project context (no paid AI calls). */
export function buildStructuredDraft(input: {
  projectName: string;
  projectDescription: string;
  goal: string;
  sourceTitles: string[];
}): CampaignDraft {
  const goal =
    input.goal.trim() ||
    `Introduce ${input.projectName} and gather early product feedback`;
  const contextLine = input.sourceTitles.length
    ? `Grounded in project context: ${input.sourceTitles.slice(0, 3).join(", ")}.`
    : input.projectDescription.trim() ||
      `Help community members understand ${input.projectName}, try a concrete step, and report what worked.`;
  return {
    title: `${input.projectName}: ${goal.slice(0, 72)}`,
    description: `${goal}. ${contextLine}`.slice(0, 2000),
    tasks: [
      {
        kind: "learn",
        title: `Understand ${input.projectName}`,
        instruction: input.sourceTitles[0]
          ? `Review "${input.sourceTitles[0]}" and note the main problem ${input.projectName} solves.`
          : `Read the project overview and confirm what ${input.projectName} helps your team do.`,
        required: true,
      },
      {
        kind: "test",
        title: "Complete the core product flow",
        instruction: `Walk through the primary flow for "${goal}" and check where friction appears.`,
        required: true,
      },
      {
        kind: "action",
        title: "Share a concrete takeaway",
        instruction:
          "Write down one step that felt clear and one step that felt confusing.",
        required: false,
      },
      {
        kind: "feedback",
        title: "Submit structured feedback",
        instruction:
          "Use the feedback box below to report bugs, unclear copy, or missing steps.",
        required: true,
      },
    ],
  };
}

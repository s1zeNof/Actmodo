import type { CampaignDraft } from "../ai/provider";
type Task = CampaignDraft["tasks"][number];
export const campaignTemplates = [
  {
    id: "onboarding",
    title: "Community onboarding",
    description:
      "Introduce your project and help members take their first useful steps.",
    steps: [
      [
        "learn",
        "Get to know {project}",
        "Read the project overview and describe who it helps.",
      ],
      [
        "action",
        "Introduce yourself",
        "Share your interests and what you hope to contribute.",
      ],
      [
        "test",
        "Take your first product step",
        "Follow the getting-started instructions and note any blockers.",
      ],
      [
        "feedback",
        "Tell us how it went",
        "Share one useful discovery and one thing we could make clearer.",
      ],
    ],
  },
  {
    id: "feedback",
    title: "Product feedback",
    description:
      "Guide a focused product test and collect actionable observations.",
    steps: [
      [
        "learn",
        "Read the testing brief",
        "Review the goal and the product flow you will test.",
      ],
      [
        "test",
        "Try the core flow",
        "Complete the flow and record expected versus actual behaviour.",
      ],
      [
        "feedback",
        "Report your findings",
        "Include reproduction steps, friction points and suggested improvements.",
      ],
    ],
  },
  {
    id: "testnet",
    title: "Testnet exploration",
    description:
      "Prepare testers, explain test steps and collect reports for manual review.",
    steps: [
      [
        "learn",
        "Prepare your test environment",
        "Use only the project's test network and test assets. Never share a seed phrase.",
      ],
      [
        "test",
        "Explore {project} on testnet",
        "Follow the supplied testnet instructions and record transaction hashes or errors.",
      ],
      [
        "feedback",
        "Submit a test report",
        "Describe the network, steps and result. The team will review reports manually; no automatic on-chain verification is performed.",
      ],
    ],
  },
  {
    id: "learning",
    title: "Learning campaign",
    description: "Turn project knowledge into a guided learning experience.",
    steps: [
      [
        "learn",
        "Explore the essentials",
        "Read the supplied learning materials for {project}.",
      ],
      [
        "action",
        "Apply what you learned",
        "Describe a concrete use case in your own words.",
      ],
      [
        "feedback",
        "Reflect on the material",
        "Share what is still unclear and what you would like to learn next.",
      ],
    ],
  },
  {
    id: "blank",
    title: "Blank campaign",
    description: "Start with an empty canvas and add your own steps.",
    steps: [],
  },
] as const;
export type CampaignTemplateId = (typeof campaignTemplates)[number]["id"];
export function buildTemplateDraft(
  id: string,
  context: {
    projectName: string;
    goal: string;
    description: string;
    sourceTitles: string[];
  },
): CampaignDraft {
  const template = campaignTemplates.find((entry) => entry.id === id);
  if (!template) throw new Error("Choose a valid campaign template.");
  return {
    title: `${context.projectName}: ${template.title}`,
    description: [
      context.goal || template.description,
      context.description,
      context.sourceTitles.length
        ? `Project materials: ${context.sourceTitles.join(", ")}.`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 2000),
    tasks: template.steps.map(([kind, title, instruction]) => ({
      kind: kind as Task["kind"],
      title: title.replaceAll("{project}", context.projectName).slice(0, 120),
      instruction: instruction
        .replaceAll("{project}", context.projectName)
        .slice(0, 1000),
      required: true,
    })),
  };
}

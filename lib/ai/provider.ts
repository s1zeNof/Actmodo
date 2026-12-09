export interface CampaignBrief {
  projectId: string;
  goal: string;
  context: string[];
}
export interface CampaignDraft {
  title: string;
  description: string;
  tasks: { title: string; instruction: string }[];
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
    super("AI generation is not enabled in Application Foundation.");
  }
}
export function getCampaignProvider(): CampaignProvider {
  // No paid provider can be selected or called in this stage.
  throw new AiUnavailableError();
}

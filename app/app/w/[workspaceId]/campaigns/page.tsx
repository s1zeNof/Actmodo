import { AiCampaignForm } from "../../../../../components/application/ai-campaign-form";
import { aiConfiguration } from "../../../../../lib/ai/http-provider";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  workspaceCampaigns,
  workspaceData,
} from "../../../../../lib/application/data";
import { CreateCampaignForm } from "../../../../../components/application/campaigns";
import {
  EmptyState,
  PageTitle,
} from "../../../../../components/application/ui";

export default async function CampaignsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const [data, campaignData] = await Promise.all([
    workspaceData(workspaceId),
    workspaceCampaigns(workspaceId),
  ]);

  const ai = aiConfiguration();
  const hasAiFeature = data.features.some(
    (feature) => feature.feature_key === "ai_campaigns" && feature.enabled,
  );
  const aiEnabled =
    ai.enabled && data.plan.ai_request_limit > 0 && hasAiFeature;
  const aiDisabledReason = !ai.enabled
    ? "provider"
    : data.plan.ai_request_limit <= 0
      ? "plan"
      : !hasAiFeature
        ? "workspace"
        : undefined;
  return (
    <>
      <PageTitle
        eyebrow="Create"
        title="Turn project context into action."
        description={`${campaignData.campaigns.length} of 25 workspace campaigns used. Draft, review tasks, and publish when ready.`}
      />
      <div className="a-two-column">
        <section className="a-card">
          <div className="a-card-heading">
            <h2>Your campaigns</h2>
          </div>
          {campaignData.campaigns.length ? (
            <div className="a-campaign-list">
              {campaignData.campaigns.map((campaign) => {
                const projectName =
                  data.projects.find((p) => p.id === campaign.project_id)
                    ?.name || "Project";
                const taskCount = campaignData.taskRows.filter(
                  (t) => t.campaign_id === campaign.id,
                ).length;
                const submissionCount = campaignData.responseCounts
                  ? campaignData.responseCounts[campaign.id] || 0
                  : null;
                return (
                  <Link
                    key={campaign.id}
                    className="a-campaign-row"
                    href={`/app/w/${workspaceId}/campaigns/${campaign.id}`}
                  >
                    <div>
                      <div className="a-campaign-row-meta">
                        <span className={`a-status-pill ${campaign.status}`}>
                          {campaign.status}
                        </span>
                        <small>{projectName}</small>
                      </div>
                      <strong>{campaign.title}</strong>
                      <p>
                        {taskCount} {taskCount === 1 ? "task" : "tasks"} ·{" "}
                        {submissionCount === null
                          ? "Response counts need setup"
                          : `${submissionCount} ${submissionCount === 1 ? "response" : "responses"}`}
                      </p>
                    </div>
                    <span className="a-text-link">
                      Open <ArrowUpRight size={14} />
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Launch your first campaign draft"
              text="Start from your saved project context or create a manual draft, review the steps, and publish a public link."
            />
          )}
        </section>

        <section className="a-card" id="new-campaign">
          <h2>Create a campaign</h2>
          {data.role !== "viewer" ? (
            data.projects.length ? (
              <CreateCampaignForm
                workspaceId={workspaceId}
                projects={data.projects}
              />
            ) : (
              <p>Create a project first before drafting a campaign.</p>
            )
          ) : (
            <p>
              Your viewer role can read campaigns. Ask an owner, admin, or
              member to create one.
            </p>
          )}
          {data.role !== "viewer" && data.projects.length > 0 && (
            <AiCampaignForm
              workspaceId={workspaceId}
              projects={data.projects}
              enabled={aiEnabled}
              disabledReason={aiDisabledReason}
              provider={
                ai.provider === "gemini"
                  ? "Gemini"
                  : ai.provider === "openrouter"
                    ? "OpenRouter"
                    : "OpenAI"
              }
            />
          )}
        </section>
      </div>
    </>
  );
}

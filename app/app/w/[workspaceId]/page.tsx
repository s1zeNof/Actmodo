import { aiConfiguration } from "../../../../lib/ai/http-provider";
import {
  workspaceData,
  workspaceCampaigns,
} from "../../../../lib/application/data";
import { Dashboard } from "../../../../components/application/dashboard";
export default async function Overview({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const [data, campaignData] = await Promise.all([
    workspaceData(workspaceId),
    workspaceCampaigns(workspaceId),
  ]);
  return (
    <Dashboard
      workspaceId={workspaceId}
      workspaceName={data.workspace.name}
      projects={data.projects}
      sourceCount={data.sources.length}
      memberCount={data.members.length}
      events={data.events}
      aiEnabled={
        aiConfiguration().enabled &&
        data.plan.ai_request_limit > 0 &&
        data.features.some(
          (feature) =>
            feature.feature_key === "ai_campaigns" && feature.enabled,
        )
      }
      campaignSummary={{
        total: campaignData.campaigns.length,
        published: campaignData.campaigns.filter(
          (c) => c.status === "published",
        ).length,
        responses: campaignData.responseCounts
          ? Object.values(campaignData.responseCounts).reduce(
              (sum, count) => sum + count,
              0,
            )
          : null,
      }}
    />
  );
}

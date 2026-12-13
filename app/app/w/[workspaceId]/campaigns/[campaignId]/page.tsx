import { CampaignOperations } from "../../../../../../components/application/campaign-operations";
import Link from "next/link";
import { responseQuery } from "../../../../../../lib/application/responses";
import { ArrowLeft } from "lucide-react";
import {
  workspaceCampaignDetail,
  workspaceData,
} from "../../../../../../lib/application/data";
import { CampaignEditor } from "../../../../../../components/application/campaigns";
import { PageTitle } from "../../../../../../components/application/ui";

export default async function CampaignDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string; campaignId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspaceId, campaignId } = await params;
  const options = responseQuery(await searchParams);
  const [data, detail] = await Promise.all([
    workspaceData(workspaceId),
    workspaceCampaignDetail(workspaceId, campaignId, options),
  ]);
  const projectName =
    data.projects.find((p) => p.id === detail.campaign.project_id)?.name ||
    "Project";

  return (
    <>
      <PageTitle
        eyebrow="Campaign editor"
        title={detail.campaign.title}
        description={
          detail.campaign.summary ||
          "Edit campaign tasks, customize the public page, and review participant responses."
        }
        action={
          <Link
            className="a-button secondary"
            href={`/app/w/${workspaceId}/campaigns`}
          >
            <ArrowLeft size={15} /> All campaigns
          </Link>
        }
      />
      <CampaignEditor
        workspaceId={workspaceId}
        workspaceSlug={data.workspace.slug}
        workspaceName={data.workspace.name}
        workspaceLogoUrl={data.workspace.logo_url || null}
        workspaceBrandKit={data.workspace.default_theme_config || null}
        canManageBrandKit={data.role === "owner" || data.role === "admin"}
        projectName={projectName}
        campaign={detail.campaign}
        initialTasks={detail.tasks}
        submissions={detail.submissions}
        responsePage={detail.responsePage}
        responseStats={detail.responseStats}
        canEdit={data.role !== "viewer"}
        operations={
          <CampaignOperations
            workspaceId={workspaceId}
            campaign={detail.campaign}
            tasks={detail.tasks}
            responses={detail.responseStats?.total || 0}
            canEdit={data.role !== "viewer"}
            now={Date.now()}
          />
        }
      />
    </>
  );
}

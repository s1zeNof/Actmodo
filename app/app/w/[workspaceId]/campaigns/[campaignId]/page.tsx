import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  workspaceCampaignDetail,
  workspaceData,
} from "../../../../../../lib/application/data";
import { CampaignEditor } from "../../../../../../components/application/campaigns";
import { PageTitle } from "../../../../../../components/application/ui";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; campaignId: string }>;
}) {
  const { workspaceId, campaignId } = await params;
  const [data, detail] = await Promise.all([
    workspaceData(workspaceId),
    workspaceCampaignDetail(workspaceId, campaignId),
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
          detail.campaign.goal ||
          "Edit campaign tasks, review copy, and control public availability."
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
        projectName={projectName}
        campaign={detail.campaign}
        initialTasks={detail.tasks}
        submissions={detail.submissions}
        canEdit={data.role !== "viewer"}
      />
    </>
  );
}

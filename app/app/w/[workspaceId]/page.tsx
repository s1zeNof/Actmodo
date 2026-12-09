import { workspaceData } from "../../../../lib/application/data";
import { Dashboard } from "../../../../components/application/dashboard";
export default async function Overview({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  return (
    <Dashboard
      workspaceId={workspaceId}
      workspaceName={data.workspace.name}
      projects={data.projects}
      sourceCount={data.sources.length}
      memberCount={data.members.length}
      events={data.events}
    />
  );
}

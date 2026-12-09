import { workspaceData } from "../../../../../lib/application/data";
import { PageTitle } from "../../../../../components/application/ui";
import { Knowledge } from "../../../../../components/application/knowledge";
export default async function KnowledgePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  return (
    <>
      <PageTitle
        eyebrow="Create"
        title="Your knowledge. A shared foundation."
        description="Keep project context in one place. The knowledge engine will build on these sources in a later release."
      />
      <Knowledge
        workspaceId={workspaceId}
        projects={data.projects}
        sources={data.sources}
        canEdit={data.role !== "viewer"}
      />
    </>
  );
}

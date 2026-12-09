import { notFound } from "next/navigation";
import { workspaceData } from "../../../../../../lib/application/data";
import { PageTitle } from "../../../../../../components/application/ui";
import { Knowledge } from "../../../../../../components/application/knowledge";
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string }>;
}) {
  const { workspaceId, projectId } = await params;
  const data = await workspaceData(workspaceId);
  const project = data.projects.find((p) => p.id === projectId);
  if (!project) notFound();
  return (
    <>
      <PageTitle
        eyebrow="Project workspace"
        title={project.name}
        description={
          project.description ||
          "Start with the context that makes your product yours."
        }
      />
      <Knowledge
        workspaceId={workspaceId}
        projectId={projectId}
        projects={[project]}
        sources={data.sources.filter((s) => s.project_id === projectId)}
        canEdit={data.role !== "viewer"}
      />
    </>
  );
}

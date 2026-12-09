import { AppShell } from "../../../../components/application/shell";
import { workspaceData, workspaceList } from "../../../../lib/application/data";
export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const data = await workspaceData(workspaceId);
  const list = await workspaceList();
  return (
    <AppShell
      workspaces={list}
      current={data.workspace}
      projects={data.projects}
      events={data.events}
      name={data.displayName}
    >
      {children}
    </AppShell>
  );
}

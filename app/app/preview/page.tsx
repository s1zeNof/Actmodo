import { notFound } from "next/navigation";
import { applicationConfig } from "../../../lib/application/config";
import { AppShell } from "../../../components/application/shell";
import { Dashboard } from "../../../components/application/dashboard";
export default function Preview() {
  if (!applicationConfig().preview) notFound();
  const workspace = {
    id: "preview",
    name: "Workspace preview",
    slug: "preview",
    plan_key: "early_access",
  };
  return (
    <AppShell
      workspaces={[workspace]}
      current={workspace}
      projects={[]}
      events={[]}
      name="Design preview"
      preview
    >
      <Dashboard
        workspaceId="preview"
        workspaceName="Workspace preview"
        projects={[]}
        sourceCount={0}
        memberCount={0}
        events={[]}
        preview
      />
    </AppShell>
  );
}

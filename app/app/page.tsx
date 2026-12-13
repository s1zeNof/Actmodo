import Link from "next/link";
import { redirect } from "next/navigation";
import { applicationConfig } from "../../lib/application/config";
import { workspaceList } from "../../lib/application/data";
import { platformAdminStatus } from "../../lib/admin/data";
import {
  AppGate,
  WorkspaceCard,
  PageTitle,
} from "../../components/application/ui";
export default async function AppPage() {
  const config = applicationConfig();
  if (!config.enabled || !config.configured) return <AppGate />;
  const workspaces = await workspaceList();
  const isAdmin = await platformAdminStatus();
  if (!workspaces.length) redirect(isAdmin ? "/app/admin" : "/app/onboarding");
  return (
    <main className="a-workspace-chooser" id="app-content">
      <Link href="/">
        <img src="/brand/wordmark.svg" alt="Actmodo" width={150} height={40} />
      </Link>
      <PageTitle
        eyebrow="Welcome back"
        title="Where will you make your next move?"
        description="Choose a workspace or give your next project a new home."
      />
      <div className="a-workspace-grid">
        {workspaces.map((w) => (
          <WorkspaceCard key={w.id} {...w} />
        ))}
      </div>
      <div className="a-inline-actions">
        {isAdmin && (
          <Link className="a-button secondary" href="/app/admin">
            Platform administration
          </Link>
        )}
        <Link className="a-button" href="/app/onboarding">
          Create workspace
        </Link>
        <Link className="a-button secondary" href="/app/profile">
          My profile
        </Link>
        <Link className="a-text-link" href="/app/invitations">
          Your invitations
        </Link>
      </div>
    </main>
  );
}

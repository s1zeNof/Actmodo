"use client";
import { LogoPicker } from "./logo-picker";
import { ActionForm } from "./forms";
import { updateWorkspaceLogo } from "../../lib/application/branding-actions";

export function WorkspaceLogoForm({
  workspaceId,
  currentUrl,
}: {
  workspaceId: string;
  currentUrl?: string | null;
}) {
  return (
    <>
      <ActionForm
        action={updateWorkspaceLogo}
        label="Save logo"
        pendingLabel="Uploading logo…"
        secondaryAction={
          currentUrl ? (
            <button
              className="a-button secondary"
              type="submit"
              name="removeLogo"
              value="true"
            >
              Remove logo
            </button>
          ) : null
        }
      >
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <LogoPicker key={currentUrl || "no-logo"} currentUrl={currentUrl} />
      </ActionForm>
    </>
  );
}

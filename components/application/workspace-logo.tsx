"use client";
import { useEffect, useState } from "react";
import { ActionForm } from "./forms";
import { updateWorkspaceLogo } from "../../lib/application/branding-actions";

export function LogoPicker({ currentUrl }: { currentUrl?: string | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="a-logo-picker">
    {(preview || currentUrl) && <img src={preview || currentUrl!} alt="Workspace logo preview" width={72} height={72} />}
    <label>Workspace logo (optional)
      <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
        const next = event.target.files?.[0];
        if (next && (next.size > 2 * 1024 * 1024 || !["image/png","image/jpeg","image/webp"].includes(next.type))) {
          event.target.value = ""; setFile(null); setError("Choose a PNG, JPEG or WebP smaller than 2 MB.");
        } else { setFile(next || null); setError(""); }
      }} />
    </label>
    <small>PNG, JPEG or WebP, up to 2 MB. You can change this later in Settings.</small>
    {error && <p className="a-message error" role="status">{error}</p>}
  </div>;
}
export function WorkspaceLogoForm({ workspaceId, currentUrl }: { workspaceId: string; currentUrl?: string | null }) {
  return <>
    <ActionForm action={updateWorkspaceLogo} label="Save logo" pendingLabel="Uploading logo…">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <LogoPicker currentUrl={currentUrl} />
    </ActionForm>
    {currentUrl && <ActionForm action={updateWorkspaceLogo} label="Remove logo">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="removeLogo" value="true" />
    </ActionForm>}
  </>;
}

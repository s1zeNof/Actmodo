"use client";
import { ActionForm } from "./forms";
import { saveAudienceAnnotation } from "../../lib/application/audience-actions";
export function AudienceNote({
  workspaceId,
  contactKey,
  note,
  tags,
}: {
  workspaceId: string;
  contactKey: string;
  note: string;
  tags: string[];
}) {
  return (
    <ActionForm action={saveAudienceAnnotation} label="Save audience note">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="contactKey" value={contactKey} />
      <label htmlFor="audience-internal-note">Internal note</label>
      <textarea
        id="audience-internal-note"
        name="note"
        maxLength={1000}
        defaultValue={note}
        rows={5}
      />
      <label>
        Tags
        <input
          name="tags"
          maxLength={128}
          defaultValue={tags.join(", ")}
          placeholder="beta-tester, product-feedback"
        />
      </label>
      <p>
        Up to five tags. Notes are shared with your workspace team. Avoid
        sensitive personal information.
      </p>
    </ActionForm>
  );
}

"use client";
import { useState } from "react";
import { ActionForm } from "../application/forms";
import { adminMutation } from "../../lib/admin/actions";

export function MemberRoleControl({
  workspaceId,
  userId,
  role,
}: {
  workspaceId: string;
  userId: string;
  role: string;
}) {
  const [confirmed, setConfirmed] = useState(false);
  if (role === "owner")
    return <span className="a-admin-protected-role">Owner · protected</span>;
  return (
    <ActionForm
      action={adminMutation}
      label="Save role"
      className="a-admin-role-form"
      submitDisabled={!confirmed}
      onSuccess={() => setConfirmed(false)}
    >
      <input type="hidden" name="operation" value="membership" />
      <input type="hidden" name="targetId" value={userId} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <select
        name="value"
        aria-label={`Workspace role for ${userId}`}
        defaultValue={role}
        onChange={() => setConfirmed(false)}
      >
        <option value="admin">Admin</option>
        <option value="member">Member</option>
        <option value="viewer">Viewer</option>
      </select>
      <label className="a-admin-confirm">
        <input
          type="checkbox"
          name="confirmed"
          required
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        Confirm
      </label>
    </ActionForm>
  );
}

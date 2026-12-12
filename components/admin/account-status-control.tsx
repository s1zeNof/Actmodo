"use client";
import { useState } from "react";
import { ActionForm } from "../application/forms";
import { adminMutation } from "../../lib/admin/actions";

export function AccountStatusControl({
  userId,
  status,
  protectedAccount,
}: {
  userId: string;
  status: string;
  protectedAccount: boolean;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [nextStatus, setNextStatus] = useState(status);
  if (protectedAccount)
    return <span className="a-admin-protected-role">Protected account</span>;
  return (
    <ActionForm
      action={adminMutation}
      label={
        nextStatus === "suspended" ? "Suspend account" : "Save account status"
      }
      className="a-admin-account-status"
      submitDisabled={!confirmed}
      onSuccess={() => setConfirmed(false)}
    >
      <input type="hidden" name="operation" value="account_status" />
      <input type="hidden" name="targetId" value={userId} />
      <label>
        Account status
        <select
          name="value"
          value={nextStatus}
          onChange={(event) => {
            setNextStatus(event.target.value);
            setConfirmed(false);
          }}
        >
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </label>
      {nextStatus === "suspended" && (
        <label>
          Reason (5–240 characters)
          <textarea name="reason" minLength={5} maxLength={240} required />
        </label>
      )}
      <label className="a-admin-confirm">
        <input
          type="checkbox"
          name="confirmed"
          required
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        I reviewed this account status change.
      </label>
    </ActionForm>
  );
}

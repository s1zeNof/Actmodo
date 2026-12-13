"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { ClosureState } from "../../lib/application/account-privacy";
import {
  requestAccountClosure,
  cancelAccountClosure,
} from "../../lib/application/profile-actions";

export function AccountPrivacyControls({ closure }: { closure: ClosureState }) {
  const [state, submit, pending] = useActionState(requestAccountClosure, {});
  const [cancelState, cancel, cancelling] = useActionState(
    cancelAccountClosure,
    {},
  );
  return (
    <div className="a-privacy-box">
      <strong>Privacy, data export &amp; account deletion</strong>
      <p>
        Your profile is private by default. Download your personal account
        records or request a review of account closure.
      </p>
      <p>
        <Link href="/privacy">Privacy Policy</Link> ·{" "}
        <Link href="/terms">Terms of Service</Link>
      </p>
      <a className="a-button secondary" href="/app/profile/export">
        Download my data (JSON)
      </a>
      <p>
        The download includes your profile, memberships and up to 200 recent
        actions. Contact hello@actmodo.xyz for additional records or
        participant-data requests.
      </p>
      {closure.unavailable ? (
        <p role="status">
          Account closure is temporarily unavailable. Contact{" "}
          <a href="mailto:hello@actmodo.xyz">hello@actmodo.xyz</a>.
        </p>
      ) : closure.request ? (
        <form action={cancel}>
          <p role="status">
            Closure request {closure.request.status}. Shared workspace data and
            audit history are retained during review.
          </p>
          <input type="hidden" name="requestId" value={closure.request.id} />
          <button className="a-button secondary" disabled={cancelling}>
            {cancelling ? "Cancelling…" : "Cancel closure request"}
          </button>
        </form>
      ) : closure.blockers.length ? (
        <div role="status">
          <p>
            You are the sole owner of these active workspaces. Transfer
            ownership to another member before requesting closure, or contact
            hello@actmodo.xyz for help.
          </p>
          <ul>
            {closure.blockers.map((w) => (
              <li key={w.id}>
                <Link href={`/app/w/${w.id}/team`}>
                  {w.name} ({w.slug})
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <form className="a-profile-form" action={submit}>
          <p>
            Request a controlled account closure. The team will review shared
            ownership and retention requirements before removing personal data.
          </p>
          <label>
            Type DELETE to confirm
            <input
              name="confirmation"
              required
              pattern="DELETE"
              autoComplete="off"
              maxLength={6}
            />
          </label>
          <label className="a-closure-confirm">
            <input type="checkbox" name="confirmed" required /> I want to
            request account closure and understand that it requires review.
          </label>
          <button className="a-button secondary" disabled={pending}>
            {pending ? "Submitting…" : "Request account closure"}
          </button>
        </form>
      )}
      {(state.error ||
        state.success ||
        cancelState.error ||
        cancelState.success) && (
        <p role="status">
          {state.error ||
            state.success ||
            cancelState.error ||
            cancelState.success}
        </p>
      )}
    </div>
  );
}

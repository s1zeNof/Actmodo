"use client";
import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { requestOAuthSignIn } from "../../lib/application/actions";
import {
  SOCIAL_PROVIDERS,
  type SocialProvider,
} from "../../lib/application/auth-flow";
import type { ActionState } from "../../lib/application/validation";
export function SocialSignIn() {
  const [state, dispatch, pending] = useActionState<ActionState, FormData>(
    requestOAuthSignIn,
    {},
  );
  const [selected, setSelected] = useState<SocialProvider | null>(null);
  return (
    <form
      action={dispatch}
      className="a-social-sign-in"
      aria-label="Social sign-in"
      aria-busy={pending}
    >
      <fieldset disabled={pending}>
        {SOCIAL_PROVIDERS.map((provider) => (
          <button
            className={`a-social-button ${provider}`}
            key={provider}
            name="provider"
            value={provider}
            type="submit"
            onClick={() => setSelected(provider)}
          >
            {pending && selected === provider ? (
              <LoaderCircle size={19} className="a-spin" aria-hidden="true" />
            ) : (
              <img
                src={`/auth-icons/${provider}.svg`}
                alt=""
                aria-hidden="true"
                width={19}
                height={19}
              />
            )}
            {pending && selected === provider
              ? "Connecting…"
              : `Continue with ${provider === "google" ? "Google" : "Discord"}`}
          </button>
        ))}
      </fieldset>
      {state.error && (
        <p className="a-message error" role="status">
          {state.error}
        </p>
      )}
    </form>
  );
}

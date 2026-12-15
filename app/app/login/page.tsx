import Link from "next/link";
import { cookies } from "next/headers";
import { applicationConfig } from "../../../lib/application/config";
import { AppGate } from "../../../components/application/ui";
import { ActionForm } from "../../../components/application/forms";
import { SocialSignIn } from "../../../components/application/social-sign-in";
import { requestSignIn } from "../../../lib/application/actions";
import {
  REFERRAL_COOKIE,
  normalizeReferralCode,
} from "../../../lib/application/referrals";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const config = applicationConfig();
  if (!config.enabled || !config.configured) return <AppGate />;
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const status = params.status;
  const referralCode = normalizeReferralCode(
    cookieStore.get(REFERRAL_COOKIE)?.value,
  );
  return (
    <main className="a-login-layout" id="app-content">
      <div className="a-login-story">
        <Link href="/">
          <img
            src="/brand/wordmark.svg"
            alt="Actmodo"
            width={170}
            height={46}
          />
        </Link>
        <div>
          <span className="a-eyebrow">Your community. In action.</span>
          <h1>
            Activate.
            <br />
            Create.
            <br />
            Transform.
          </h1>
          <p>The next chapter of Web3 growth starts with a clear next step.</p>
        </div>
        <span>Don’t wait. Just ACT.</span>
      </div>
      <div className="a-login-form">
        <span className="a-small-badge">Private Early Access</span>
        <h2>Welcome to your next move.</h2>
        <p>
          Choose Google, Discord or an email link. Use the email linked to your
          approved account. Public registration is not open.
        </p>
        {referralCode && (
          <p className="a-message success" role="status">
            Invited via referral code <strong>{referralCode}</strong> — sign in
            and publish your first campaign to unlock +3 welcome AI units.
          </p>
        )}
        {status &&
          ["expired", "cancelled", "failed", "unavailable"].includes(
            status,
          ) && (
            <p className="a-message error">
              {status === "expired"
                ? "That sign-in link is missing, expired or already used. Request another in this browser."
                : status === "cancelled"
                  ? "Sign-in was cancelled. You can try again when you’re ready."
                  : status === "unavailable"
                    ? "We couldn’t verify access right now. Please try again shortly."
                    : "We couldn’t complete sign-in. Please try again."}
            </p>
          )}
        <SocialSignIn />
        <div className="a-auth-divider">
          <span>or continue with email</span>
        </div>
        <ActionForm
          action={requestSignIn}
          label="Send sign-in link"
          pendingLabel="Sending…"
        >
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@yourproject.xyz"
            />
          </label>
        </ActionForm>
        <p className="a-form-note">
          Open the link in the same browser. Need help?{" "}
          <a href="mailto:hello@actmodo.xyz">Contact the team.</a>
        </p>
        <p className="a-form-note"><Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms of Service</Link></p>
        <Link className="a-text-link" href="/">
          Back to the website
        </Link>
      </div>
    </main>
  );
}

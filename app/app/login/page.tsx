import Link from "next/link";
import { applicationConfig } from "../../../lib/application/config";
import { AppGate } from "../../../components/application/ui";
import { ActionForm } from "../../../components/application/forms";
import { requestSignIn } from "../../../lib/application/actions";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const config = applicationConfig();
  if (!config.enabled || !config.configured) return <AppGate />;
  const status = (await searchParams).status;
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
          Sign in with the email linked to your invited account. Public
          registration is not open.
        </p>
        {status === "expired" && (
          <p className="a-message error">
            That sign-in link is missing, expired or already used. Request
            another in this browser.
          </p>
        )}
        <ActionForm action={requestSignIn} label="Send sign-in link">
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
        <Link className="a-text-link" href="/">
          Back to the website
        </Link>
      </div>
    </main>
  );
}

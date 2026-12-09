import Link from "next/link";
import { requireUser } from "../../../lib/application/data";
import { OnboardingForm } from "../../../components/application/forms";
export default async function Onboarding() {
  await requireUser();
  return (
    <main className="a-onboarding" id="app-content">
      <Link href="/app">
        <img src="/brand/wordmark.svg" alt="Actmodo" width={160} height={43} />
      </Link>
      <span className="a-eyebrow">A shared place to start</span>
      <h1>Make room for your next idea.</h1>
      <p>
        Set up a workspace and your first project. You can invite your team
        next.
      </p>
      <OnboardingForm />
      <Link className="a-text-link" href="/app/invitations">
        Already invited to a workspace?
      </Link>
    </main>
  );
}

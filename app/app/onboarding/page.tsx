import Link from "next/link";
import { cookies } from "next/headers";
import { requireUser } from "../../../lib/application/data";
import { OnboardingForm } from "../../../components/application/forms";
import {
  REFERRAL_COOKIE,
  normalizeReferralCode,
} from "../../../lib/application/referrals";
export default async function Onboarding() {
  const { db, user } = await requireUser();
  const [workspacesRes, profileRes, cookieStore] = await Promise.all([
    db.from("workspaces").select("slug"),
    db
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle(),
    cookies(),
  ]);
  const referralCode = normalizeReferralCode(
    cookieStore.get(REFERRAL_COOKIE)?.value,
  );
  const existingSlugs = (
    (workspacesRes.data || []) as { slug: string }[]
  ).map((w) => w.slug);
  const defaultDisplayName = profileRes.data?.display_name || "";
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
      {referralCode && (
        <p className="a-message success" role="status">
          Referral code <strong>{referralCode}</strong> detected — finish
          onboarding and publish your first campaign (or confirm the code in{" "}
          <Link href="/app/profile#referrals">Profile → Invite &amp; earn</Link>
          ) to unlock +3 welcome AI units.
        </p>
      )}
      <OnboardingForm
        existingSlugs={existingSlugs}
        defaultDisplayName={defaultDisplayName}
      />
      <Link className="a-text-link" href="/app/invitations">
        Already invited to a workspace?
      </Link>
    </main>
  );
}

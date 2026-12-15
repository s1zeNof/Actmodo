import { cookies } from "next/headers";
import { accountClosureState } from "../../../lib/application/account-privacy";
import type { Metadata } from "next";
import { accountProfile } from "../../../lib/application/data";
import { platformAdminStatus } from "../../../lib/admin/data";
import { SITE_URL } from "../../../lib/site";
import {
  REFERRAL_COOKIE,
  normalizeReferralCode,
} from "../../../lib/application/referrals";
import { ProfileView } from "../../../components/application/profile-view";

export const metadata: Metadata = {
  title: "Account Profile — Actmodo",
  robots: { index: false, follow: false },
};

export default async function AccountProfilePage() {
  const [profile, isPlatformAdmin, closure, cookieStore] = await Promise.all([
    accountProfile(),
    platformAdminStatus(),
    accountClosureState(),
    cookies(),
  ]);
  const pendingReferralCookie = normalizeReferralCode(
    cookieStore.get(REFERRAL_COOKIE)?.value,
  );
  return (
    <ProfileView
      closure={closure}
      profile={profile}
      isPlatformAdmin={isPlatformAdmin}
      siteOrigin={SITE_URL}
      pendingReferralCookie={pendingReferralCookie}
    />
  );
}

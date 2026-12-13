import { accountClosureState } from "../../../lib/application/account-privacy";
import type { Metadata } from "next";
import { accountProfile } from "../../../lib/application/data";
import { platformAdminStatus } from "../../../lib/admin/data";
import { ProfileView } from "../../../components/application/profile-view";

export const metadata: Metadata = {
  title: "Account Profile — Actmodo",
  robots: { index: false, follow: false },
};

export default async function AccountProfilePage() {
  const [profile, isPlatformAdmin, closure] = await Promise.all([
    accountProfile(),
    platformAdminStatus(),
    accountClosureState(),
  ]);
  return (
    <ProfileView closure={closure} profile={profile} isPlatformAdmin={isPlatformAdmin} />
  );
}

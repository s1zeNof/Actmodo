import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "../application/data";
export const platformAdminStatus = cache(async () => {
  const { db } = await requireUser();
  const result = await db.rpc("is_platform_admin");
  return !result.error && result.data === true;
});
export const requirePlatformAdmin = cache(async () => {
  const access = await requireUser();
  if (!(await platformAdminStatus())) notFound();
  return access;
});
export type AdminSection =
  "users" | "workspaces" | "plans" | "campaigns" | "audit";
export async function adminData(section: AdminSection, page: number) {
  const { db } = await requirePlatformAdmin();
  const [overview, directory, referralsRes] = await Promise.all([
    db.rpc("admin_overview"),
    db.rpc("admin_directory", { p_section: section, p_page: page }),
    db.rpc("admin_referral_overview"),
  ]);
  if (overview.error || directory.error || !overview.data || !directory.data)
    throw new Error("Administration data is temporarily unavailable.");
  let directoryRows = directory.data.rows as Record<string, unknown>[];
  if (section === "users") {
    const details = await db.rpc("admin_account_details", { p_page: page });
    if (details.error || !details.data)
      throw new Error(
        "Account administration data is temporarily unavailable.",
      );
    const detailsById = new Map(
      (details.data.rows as Record<string, unknown>[]).map((row) => [
        String(row.id),
        row,
      ]),
    );
    directoryRows = directoryRows.map((row) => ({
      ...row,
      ...detailsById.get(String(row.id)),
    }));
  }
  const referrals =
    !referralsRes.error && referralsRes.data && typeof referralsRes.data === "object"
      ? (referralsRes.data as {
          total_clicks: number;
          total_registered: number;
          total_activated: number;
          total_bonus_units: number;
        })
      : null;
  return {
    referrals,
    overview: overview.data as {
      users: number;
      approved_users: number;
      workspaces: number;
      projects: number;
      published_campaigns: number;
      responses: number;
      ai_units: number;
      failed_ai_requests: number;
      plans: {
        key: string;
        project_limit: number;
        member_limit: number;
        ai_request_limit: number;
        campaign_limit: number;
      }[];
    },
    directory: {
      rows: directoryRows,
      total: directory.data.total,
      page: directory.data.page,
      page_size: directory.data.page_size,
    } as {
      rows: Record<string, unknown>[];
      total: number;
      page: number;
      page_size: number;
    },
  };
}

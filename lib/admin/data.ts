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
export type AdminSection = "users" | "workspaces" | "campaigns" | "audit";
export async function adminData(section: AdminSection, page: number) {
  const { db } = await requirePlatformAdmin();
  const [overview, directory] = await Promise.all([
    db.rpc("admin_overview"),
    db.rpc("admin_directory", { p_section: section, p_page: page }),
  ]);
  if (overview.error || directory.error || !overview.data || !directory.data)
    throw new Error("Administration data is temporarily unavailable.");
  return {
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
      }[];
    },
    directory: directory.data as {
      rows: Record<
        string,
        string | number | boolean | Record<string, unknown>
      >[];
      total: number;
      page: number;
      page_size: number;
    },
  };
}

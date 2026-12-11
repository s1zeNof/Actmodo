import "server-only";
import { requireWorkspace } from "./data";
import {
  audienceQuery,
  type AudienceDirectory,
  type AudienceDetail,
  type CampaignInsights,
} from "./audience";
export async function audienceDirectory(
  workspaceId: string,
  query: ReturnType<typeof audienceQuery>,
) {
  const access = await requireWorkspace(workspaceId);
  const result = await access.db.rpc("workspace_audience", {
    p_workspace_id: workspaceId,
    p_search: query.search,
    p_segment: query.segment,
    p_tag: query.tag,
    p_page: query.page,
  });
  return {
    ...access,
    data: result.error ? null : (result.data as AudienceDirectory | null),
  };
}
export async function audienceDetail(
  workspaceId: string,
  contactKey: string,
  page: number,
) {
  const access = await requireWorkspace(workspaceId);
  const result = await access.db.rpc("workspace_audience_detail", {
    p_workspace_id: workspaceId,
    p_contact_key: contactKey,
    p_page: page,
  });
  return {
    ...access,
    error: Boolean(result.error),
    data: result.data as AudienceDetail | null,
  };
}
export async function campaignInsights(workspaceId: string) {
  const access = await requireWorkspace(workspaceId);
  const result = await access.db.rpc("workspace_campaign_insights", {
    p_workspace_id: workspaceId,
  });
  return {
    ...access,
    data: result.error ? null : (result.data as CampaignInsights | null),
  };
}

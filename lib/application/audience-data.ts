import "server-only";
import { requireWorkspace } from "./data";
import {
  audienceQuery,
  insightsQuery,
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
export async function campaignInsights(
  workspaceId: string,
  query?: ReturnType<typeof insightsQuery>,
) {
  const access = await requireWorkspace(workspaceId);
  const filters = query ?? insightsQuery({});
  const [filtered, blockRes] = await Promise.all([
    access.db.rpc("workspace_campaign_insights_filtered", {
      p_workspace_id: workspaceId,
      p_days: filters.days,
      p_campaign_id: filters.campaignId,
      p_from_date: filters.from,
      p_to_date: filters.to,
    }),
    access.db.rpc("workspace_block_insights", {
      p_workspace_id: workspaceId,
      p_days: filters.days,
      p_campaign_id: filters.campaignId,
      p_from_date: filters.from,
      p_to_date: filters.to,
    }),
  ]);
  const blocksAvailable = !blockRes.error && Boolean(blockRes.data);
  const blocks = blocksAvailable
    ? (((blockRes.data as { blocks?: CampaignInsights["blocks"] })?.blocks) ||
      [])
    : [];
  if (!filtered.error && filtered.data) {
    return {
      ...access,
      data: {
        ...(filtered.data as CampaignInsights),
        filtered: true,
        blocks,
        blocksAvailable,
      },
    };
  }
  const fallback = await access.db.rpc("workspace_campaign_insights", {
    p_workspace_id: workspaceId,
  });
  return {
    ...access,
    data: fallback.error
      ? null
      : ({
          ...(fallback.data as CampaignInsights),
          filtered: false,
          blocks,
          blocksAvailable,
        } as CampaignInsights),
  };
}

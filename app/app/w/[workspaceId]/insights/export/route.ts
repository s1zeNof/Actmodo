import { z } from "zod";
import { campaignInsights } from "../../../../../../lib/application/audience-data";
import {
  insightsCsv,
  insightsQuery,
} from "../../../../../../lib/application/audience";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  const input = z.object({ workspaceId: z.uuid() }).safeParse(await params);
  if (!input.success) {
    return Response.json(
      { error: "Workspace not found" },
      { status: 404, headers },
    );
  }
  const query = insightsQuery(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const { role, data } = await campaignInsights(input.data.workspaceId, query);
  if (role === "viewer") {
    return Response.json(
      { error: "Your role cannot export analytics reports." },
      { status: 403, headers },
    );
  }
  if (!data) {
    return Response.json(
      { error: "Insights export is not available yet." },
      { status: 503, headers },
    );
  }
  const csv = insightsCsv(data, query.section);
  const dateSuffix = data.range
    ? `${data.range.from_date}_to_${data.range.to_date}`
    : "last-30d";
  return new Response(csv, {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="actmodo-insights-${query.section}-${dateSuffix}.csv"`,
    },
  });
}

import { z } from "zod";
import {
  requireWorkspace,
  type CampaignSubmission,
} from "../../../../../../../lib/application/data";
import {
  responseQuery,
  responsesCsv,
} from "../../../../../../../lib/application/responses";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
export async function GET(
  request: Request,
  { params }: { params: Promise<{ workspaceId: string; campaignId: string }> },
) {
  const input = z
    .object({ workspaceId: z.uuid(), campaignId: z.uuid() })
    .safeParse(await params);
  if (!input.success)
    return Response.json(
      { error: "Campaign not found" },
      { status: 404, headers },
    );
  const { workspaceId, campaignId } = input.data;
  const { db, role } = await requireWorkspace(workspaceId);
  if (role === "viewer")
    return Response.json(
      { error: "Your role cannot export participant details." },
      { status: 403, headers },
    );
  const campaign = await db
    .from("campaigns")
    .select("id")
    .eq("id", campaignId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (campaign.error)
    return Response.json(
      { error: "Export is temporarily unavailable." },
      { status: 503, headers },
    );
  if (!campaign.data)
    return Response.json(
      { error: "Campaign not found" },
      { status: 404, headers },
    );
  const options = responseQuery(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const cutoff = new Date().toISOString();
  const query = () => {
    let result = db
      .from("campaign_submissions")
      .select("*", { count: "exact" })
      .eq("workspace_id", workspaceId)
      .eq("campaign_id", campaignId)
      .lte("created_at", cutoff);
    if (options.status !== "all")
      result = result.eq("review_status", options.status);
    return result.order("created_at").order("id");
  };
  const batchSize = 100;
  const first = await query().range(0, batchSize - 1);
  if (first.error)
    return Response.json(
      { error: "Export is temporarily unavailable." },
      { status: 503, headers },
    );
  const total = first.count ?? first.data.length;
  if (total > 10000)
    return Response.json(
      {
        error:
          "Export is limited to 10,000 responses. Select a review-status filter to narrow the export.",
      },
      { status: 422, headers },
    );
  const encoder = new TextEncoder();
  let offset = 0;
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(responsesCsv([])));
    },
    async pull(controller) {
      if (cancelled) return;
      if (offset >= total) {
        controller.close();
        return;
      }
      try {
        const batch =
          offset === 0
            ? first
            : await query()
                .range(offset, offset + batchSize - 1)
                .abortSignal(request.signal);
        if (cancelled) return;
        if (batch.error || !batch.data?.length)
          throw new Error("Export interrupted");
        controller.enqueue(
          encoder.encode(
            responsesCsv(batch.data as CampaignSubmission[], false),
          ),
        );
        offset += batch.data.length;
      } catch {
        if (!cancelled)
          controller.error(
            new Error("CSV export was interrupted. Please retry."),
          );
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="actmodo-responses-${campaignId}.csv"`,
    },
  });
}

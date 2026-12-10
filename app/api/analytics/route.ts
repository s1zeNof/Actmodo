import { analyticsConfig } from "../../../lib/analytics/config";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { enabled: analyticsConfig().enabled },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}

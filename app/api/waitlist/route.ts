import { handleWaitlist } from "../../../lib/waitlist";
export const runtime = "nodejs";
export const maxDuration = 15;
export async function POST(request: Request) {
  return handleWaitlist(request, {
    apiKey: process.env.BREVO_API_KEY,
    listId: process.env.BREVO_WAITLIST_LIST_ID,
    fetch: globalThis.fetch,
  });
}

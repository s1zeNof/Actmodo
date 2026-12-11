import { z } from "zod";
const responseSchema = z.object({
  count: z.number().int().nonnegative(),
  contacts: z
    .array(
      z.object({
        email: z.string().email().max(254),
        createdAt: z.string().max(80).optional(),
      }),
    )
    .max(20),
});
export async function readWaitlist(
  page: number,
  dependencies: {
    apiKey?: string;
    listId?: string;
    fetch: typeof fetch;
  },
) {
  const listId = Number(dependencies.listId);
  if (
    !dependencies.apiKey?.trim() ||
    !Number.isSafeInteger(listId) ||
    listId < 1
  )
    return { error: "Waitlist integration is not configured." } as const;
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000)
    return { error: "Invalid page." } as const;
  try {
    const result = await dependencies.fetch(
      `https://api.brevo.com/v3/contacts/lists/${listId}/contacts?limit=20&offset=${(page - 1) * 20}&sort=desc`,
      {
        headers: {
          "api-key": dependencies.apiKey.trim(),
          accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!result.ok)
      return {
        error:
          "Waitlist is temporarily unavailable. Check Brevo Contacts read permissions and list configuration.",
      } as const;
    const data = responseSchema.safeParse(await result.json());
    if (!data.success)
      return { error: "Waitlist data is temporarily unavailable." } as const;
    return { data: data.data } as const;
  } catch {
    return {
      error: "Waitlist is temporarily unavailable. Please try again.",
    } as const;
  }
}

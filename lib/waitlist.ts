import { isAllowedOrigin, publicUrl } from "./site";
import { CONTACT_EMAIL } from "./brand";

type Dependencies = { apiKey?: string; listId?: string; fetch: typeof fetch };
const MAX_BYTES = 4096;
const unavailable = `We could not save your request. Please try again shortly or contact ${CONTACT_EMAIL}.`;
const reply = (body: object, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function handleWaitlist(
  request: Request,
  dependencies: Dependencies,
): Promise<Response> {
  try {
    const origin = request.headers.get("origin");
    if (origin && !isAllowedOrigin(origin, request.url))
      return reply(
        { error: "Please submit the form from the Actmodo website." },
        403,
      );
    if (
      !request.headers
        .get("content-type")
        ?.toLowerCase()
        .startsWith("application/json")
    )
      return reply({ error: "Expected a JSON request." }, 415);
    if (Number(request.headers.get("content-length")) > MAX_BYTES)
      return reply({ error: "Request is too large." }, 413);
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Invalid request." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          await reader.cancel();
          return reply({ error: "Request is too large." }, 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return reply({ error: "Invalid request." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return reply({ error: "Invalid request." }, 400);
    const input = body as Record<string, unknown>;
    if (input.website) return reply({ ok: true }, 200);
    const email =
      typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return reply({ error: "Enter a valid email address." }, 400);
    if (input.consent !== "on")
      return reply(
        { error: "Please agree to receive early access updates." },
        400,
      );
    const listId = Number(dependencies.listId);
    if (
      !dependencies.apiKey?.trim() ||
      !Number.isSafeInteger(listId) ||
      listId <= 0
    )
      return reply({ error: unavailable }, 503);

    // No filesystem fallback, personal-data logging, client key or unsubscribe reset.
    const response = await dependencies.fetch(
      "https://api.brevo.com/v3/contacts",
      {
        method: "POST",
        headers: {
          "api-key": dependencies.apiKey.trim(),
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          email,
          listIds: [listId],
          updateEnabled: true,
          attributes: {
            ACTMODO_CONSENT: true,
            ACTMODO_CONSENT_AT: new Date().toISOString(),
            ACTMODO_CONSENT_VERSION: "early-access-v1",
            ACTMODO_SOURCE: publicUrl("/#waitlist"),
          },
        }),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      },
    );
    if (!response.ok) return reply({ error: unavailable }, 503);
    return reply({ ok: true }, 201);
  } catch {
    return reply({ error: unavailable }, 503);
  }
}

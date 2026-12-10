import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { applicationConfig } from "./lib/application/config";
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const config = applicationConfig();
  const pathname = request.nextUrl.pathname;
  if (
    (pathname === "/app/preview" || pathname.startsWith("/app/preview/")) &&
    !config.preview
  ) {
    return new NextResponse("Not found", {
      status: 404,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }
  if (
    (!config.enabled || !config.configured) &&
    (pathname.startsWith("/app/w/") ||
      pathname === "/app/admin" ||
      pathname.startsWith("/app/admin/") ||
      pathname === "/app/onboarding" ||
      pathname === "/app/invitations")
  ) {
    const closed = NextResponse.redirect(
      new URL("/app", request.url),
      request.method === "POST" ? 303 : 307,
    );
    closed.headers.set("Cache-Control", "private, no-store");
    closed.headers.set("X-Robots-Tag", "noindex, nofollow");
    return closed;
  }
  if (config.enabled && config.configured) {
    const client = createServerClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(values) {
            values.forEach(({ name, value }) =>
              request.cookies.set(name, value),
            );
            response = NextResponse.next({ request });
            values.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options),
            );
          },
        },
      },
    );
    try {
      await client.auth.getUser();
    } catch {
      /* Pages/actions fail closed through requireUser. */
    }
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
export const config = { matcher: ["/app/:path*", "/auth/:path*"] };

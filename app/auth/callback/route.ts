import { NextResponse } from "next/server";
import { SITE_URL } from "../../../lib/site";
import { applicationConfig, authOrigin } from "../../../lib/application/config";
import { supabaseServer } from "../../../lib/supabase/server";
export async function GET(request: Request) {
  const config = applicationConfig();
  const origin = authOrigin(
    SITE_URL,
    process.env.APP_AUTH_ORIGIN,
    Boolean(process.env.VERCEL),
  );
  const go = (path: string) =>
    NextResponse.redirect(`${origin}${path}`, {
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!config.enabled || !config.configured) return go("/app");
  const code = new URL(request.url).searchParams.get("code");
  if (!code) return go("/app/login?status=expired");
  const db = await supabaseServer();
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (error) return go("/app/login?status=expired");
  const user = await db.auth.getUser();
  const access = await db.rpc("has_early_access");
  if (!user.data.user || access.error || !access.data) {
    await db.auth.signOut();
    return go("/app/access");
  }
  return go("/app");
}

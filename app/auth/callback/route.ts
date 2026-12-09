import { NextResponse } from "next/server";
import { SITE_URL } from "../../../lib/site";
import { applicationConfig, authOrigin } from "../../../lib/application/config";
import { supabaseServer } from "../../../lib/supabase/server";
import {
  completeSignIn,
  callbackFailure,
} from "../../../lib/application/auth-flow";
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
  const params = new URL(request.url).searchParams;
  if (params.has("error")) return go(callbackFailure(params.get("error")));
  const code = params.get("code");
  if (!code) return go("/app/login?status=expired");
  const db = await supabaseServer();
  return go(await completeSignIn(db, code));
}

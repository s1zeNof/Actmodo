import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SITE_URL } from "../../../lib/site";
import { applicationConfig, authOrigin } from "../../../lib/application/config";
import { supabaseServer } from "../../../lib/supabase/server";
import {
  completeSignIn,
  callbackFailure,
} from "../../../lib/application/auth-flow";
import {
  normalizeReferralCode,
  REFERRAL_COOKIE,
} from "../../../lib/application/referrals";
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
  const destination = await completeSignIn(db, code);
  const response = go(destination);
  if (destination === "/app") {
    try {
      const cookieStore = await cookies();
      const refCode = normalizeReferralCode(
        cookieStore.get(REFERRAL_COOKIE)?.value,
      );
      if (refCode) {
        const res = await db.rpc("claim_referral_attribution", {
          p_code: refCode,
        });
        if (!res.error) {
          response.cookies.delete(REFERRAL_COOKIE);
        }
      }
    } catch {
      /* Referral attribution must never interrupt sign-in. */
    }
  }
  return response;
}

import { NextResponse } from "next/server";
import { SITE_URL } from "../../../lib/site";
import { applicationConfig, authOrigin } from "../../../lib/application/config";
import { supabasePublic } from "../../../lib/supabase/server";
import {
  normalizeReferralCode,
  REFERRAL_COOKIE,
} from "../../../lib/application/referrals";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const clean = normalizeReferralCode(code);
  const origin = authOrigin(
    SITE_URL,
    process.env.APP_AUTH_ORIGIN,
    Boolean(process.env.VERCEL),
  );
  const response = NextResponse.redirect(`${origin}/`, {
    status: 302,
    headers: { "Cache-Control": "private, no-store" },
  });
  if (!clean) return response;

  const config = applicationConfig();
  if (config.enabled && config.configured) {
    try {
      const db = supabasePublic();
      await db.rpc("record_referral_click", { p_code: clean });
    } catch {
      /* Never block redirect if referral migration is unavailable. */
    }
  }

  response.cookies.set(REFERRAL_COOKIE, clean, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export const SOCIAL_PROVIDERS = ["google", "discord"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];
export function socialProvider(value: unknown): SocialProvider | null {
  return typeof value === "string" &&
    SOCIAL_PROVIDERS.includes(value as SocialProvider)
    ? (value as SocialProvider)
    : null;
}
export function validAuthorizationUrl(value: string, supabaseUrl: string) {
  try {
    const target = new URL(value);
    const expected = new URL(supabaseUrl);
    return (
      target.origin === expected.origin &&
      target.pathname === "/auth/v1/authorize" &&
      !target.username &&
      !target.password
    );
  } catch {
    return false;
  }
}

type CallbackClient = {
  auth: {
    exchangeCodeForSession(code: string): PromiseLike<{ error: unknown }>;
    getUser(): PromiseLike<{
      data: { user: { id: string } | null };
      error: unknown;
    }>;
    signOut(options: { scope: "local" }): PromiseLike<unknown>;
  };
  rpc(name: "has_early_access"): PromiseLike<{ data: unknown; error: unknown }>;
};
/** Shared completion policy for email, Google and Discord. No provider-specific bypass. */
export async function completeSignIn(
  client: CallbackClient,
  code: string,
): Promise<string> {
  const discard = async () => {
    try {
      await client.auth.signOut({ scope: "local" });
    } catch {
      /* Subsequent reads still require a verified access grant. */
    }
  };
  try {
    const exchange = await client.auth.exchangeCodeForSession(code);
    if (exchange.error) {
      await discard();
      return "/app/login?status=expired";
    }
    const identity = await client.auth.getUser();
    if (identity.error || !identity.data.user) {
      await discard();
      return "/app/login?status=failed";
    }
    const access = await client.rpc("has_early_access");
    if (access.error) {
      await discard();
      return "/app/login?status=unavailable";
    }
    if (access.data !== true) {
      await discard();
      return "/app/access";
    }
    return "/app";
  } catch {
    await discard();
    return "/app/login?status=unavailable";
  }
}
export function callbackFailure(error: string | null) {
  return error === "access_denied"
    ? "/app/login?status=cancelled"
    : "/app/login?status=failed";
}

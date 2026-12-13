type Account = {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string;
  user_metadata?: Record<string, unknown>;
  identities?: { provider: string; created_at?: string }[];
};

// Export documented identity fields only. OAuth tokens and arbitrary metadata are excluded.
export function personalAccountExport(user: Account, personalData: unknown) {
  const metadata: Record<string, string> = {};
  for (const key of [
    "name",
    "full_name",
    "display_name",
    "preferred_username",
    "avatar_url",
    "picture",
  ]) {
    const value = user.user_metadata?.[key];
    if (typeof value === "string") metadata[key] = value;
  }
  return {
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
      metadata,
      identities:
        user.identities?.map(({ provider, created_at }) => ({
          provider,
          created_at,
        })) || [],
    },
    personal_data: personalData,
    scope:
      "Your account, profile, memberships, up to 200 recent actor audit events and up to 50 closure requests. For additional data requests contact hello@actmodo.xyz.",
  };
}

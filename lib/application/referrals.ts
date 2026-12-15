export const REFERRAL_COOKIE = "actmodo_ref";
export const REFERRAL_CODE_RE = /^[a-z0-9][a-z0-9_-]{2,29}$/;

export function normalizeReferralCode(raw: string | null | undefined): string {
  const clean = String(raw || "")
    .trim()
    .toLowerCase();
  return REFERRAL_CODE_RE.test(clean) ? clean : "";
}

export const REFERRAL_MILESTONES = [
  { target: 1, reward: "+5 AI units per activated referral" },
  { target: 3, reward: "+10 bonus AI units" },
  { target: 5, reward: "+20 bonus AI units" },
] as const;

export type ReferralReward = {
  id: string;
  label: string;
  ai_units: number;
  workspace_id: string | null;
  created_at: string;
};

export type ReferralSummary = {
  available: boolean;
  referral_code: string;
  username: string | null;
  referral_workspace_id: string | null;
  clicks: number;
  registered_count: number;
  activated_count: number;
  ai_units_earned: number;
  invited_by_code: string | null;
  invited_status: "registered" | "activated" | null;
  rewards: ReferralReward[];
};

import { requireUser } from "./data";

export type ClosureState = {
  blockers: { id: string; name: string; slug: string }[];
  request: { id: string; status: string; created_at: string } | null;
  unavailable: boolean;
};

export async function accountClosureState(): Promise<ClosureState> {
  const { db, user } = await requireUser();
  const [blockers, request] = await Promise.all([
    db.rpc("account_closure_blockers"),
    db
      .from("account_deletion_requests")
      .select("id,status,created_at")
      .eq("user_id", user.id)
      .in("status", ["pending", "reviewed"])
      .maybeSingle(),
  ]);
  return {
    blockers: blockers.data || [],
    request: request.data,
    unavailable: Boolean(blockers.error || request.error),
  };
}

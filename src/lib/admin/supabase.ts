import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Public values (publishable key is safe to ship); override with VITE_* at build time.
const URL = import.meta.env.VITE_SUPABASE_URL || "https://ybedetvphckpzomzpboe.supabase.co";
const KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_3wSq2GolNg5VQ8kv1hABLQ_0sgkOZuc";

let client: SupabaseClient | null = null;

/** Lazy so SSR never touches localStorage. */
export function getSupabase(): SupabaseClient {
  client ??= createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "vnvh-admin-auth" },
  });
  return client;
}

export type MfaState = "none" | "aal2" | "verify" | "enroll";
/** Where the session stands: no session, fully signed in, needs TOTP code, or needs TOTP enrolment. */
export async function mfaState(): Promise<MfaState> {
  const auth = getSupabase().auth;
  const { data: s } = await auth.getSession();
  if (!s.session) return "none";
  const { data, error } = await auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return "none";
  if (data.currentLevel === "aal2") return "aal2";
  return data.nextLevel === "aal2" ? "verify" : "enroll";
}

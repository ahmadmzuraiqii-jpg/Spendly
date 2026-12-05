import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase-backed authentication.
 *
 * Used by `/login` and Server Components via `getUserId()` (local JWT claim
 * verification via `getClaims()`, memoized per request with React `cache()`),
 * and by mutating Server Actions via `getVerifiedUserId()` (canonical
 * `getUser()` check against Supabase Auth).
 */

function rethrowIfDynamicUsage(err: unknown): void {
  if (
    err &&
    typeof err === "object" &&
    "digest" in err &&
    err.digest === "DYNAMIC_SERVER_USAGE"
  ) {
    throw err;
  }
}

/**
 * Verifies if there is an active Supabase session.
 */
export async function isAuthenticated(): Promise<boolean> {
  return (await getUserId()) !== null;
}

/**
 * Verifies the JWT claims locally via `getClaims()` and returns the user ID,
 * memoized per request with React `cache()`.
 */
export const getUserId = cache(async (): Promise<string | null> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error) return null;
    return data?.claims?.sub ?? null;
  } catch (err) {
    rethrowIfDynamicUsage(err);
    console.error("Auth check error:", err);
    return null;
  }
});

/**
 * Validates the user session directly with the Supabase Auth server via
 * `getUser()`. Intended for mutating Server Actions needing canonical validation.
 */
export async function getVerifiedUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error) return null;
    return user?.id ?? null;
  } catch (err) {
    rethrowIfDynamicUsage(err);
    console.error("Auth check error:", err);
    return null;
  }
}

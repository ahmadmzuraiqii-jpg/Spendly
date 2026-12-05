import { createClient, getSupabaseEnv } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const isLoginRoute = request.nextUrl.pathname.startsWith("/login");
  let userId: string | null = null;

  try {
    const { supabaseUrl, supabaseKey } = getSupabaseEnv();
    if (!supabaseUrl || !supabaseKey) {
      throw new Error(
        "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      );
    }
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (!error) {
      userId = data?.claims?.sub ?? null;
    }
  } catch (err) {
    console.error("Proxy auth error:", err);
    userId = null;
  }

  if (!userId && !isLoginRoute) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (userId && isLoginRoute) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};

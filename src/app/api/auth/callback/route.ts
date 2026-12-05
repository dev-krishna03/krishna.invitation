import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, url));
    }

    // First sign-in via OAuth / magic link: ensure the Prisma user row exists in public.users.
    if (data.user) {
      await syncSupabaseUserToPrisma(data.user).catch(() => {});
    }
  }

  return NextResponse.redirect(new URL(next, url));
}

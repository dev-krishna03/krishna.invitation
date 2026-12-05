import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import type { User, UserRole } from "@prisma/client";
import { hasAdminCookie } from "@/lib/admin-access";
import { isFrontendDemoMode } from "@/lib/demo-store";
import { hasValidSupabaseConfig, syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";

export async function requireUser(): Promise<User | NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (await hasAdminCookie()) {
      const seeded = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" } });
      if (seeded) return seeded;
    }

    // Only auto-fallback to demo account when explicitly in demo mode or when Supabase isn't configured.
    if (isFrontendDemoMode() || !hasValidSupabaseConfig()) {
      const demo = await prisma.user.findFirst({
        where: {
          OR: [
            { email: "demo@krishnaweddings.com" },
            { email: "demo@invites.local" },
          ],
        },
      });
      if (demo) return demo;
    }

    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return await syncSupabaseUserToPrisma(user);
  } catch {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }
}

export async function requireRole(role: UserRole): Promise<User | NextResponse> {
  const r = await requireUser();
  if (r instanceof NextResponse) return r;
  if (r.role !== role) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return r;
}

export async function requireSuperAdmin(): Promise<User | NextResponse> {
  if (await hasAdminCookie()) {
    const seeded = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" } });
    if (seeded) return seeded;
  }
  return requireRole("SUPER_ADMIN" as UserRole);
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasValidSupabaseConfig } from "@/lib/supabase/sync-user";
import { hasSupabaseServiceRoleConfig } from "@/lib/supabase/admin";
import { isFrontendDemoMode } from "@/lib/demo-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseAuthConfigured = hasValidSupabaseConfig();
  const serviceRoleConfigured = hasSupabaseServiceRoleConfig();
  const demoFallbackActive = isFrontendDemoMode();

  let dbHost = "unconfigured";
  const rawUrl = process.env.DATABASE_URL ?? "";
  const hostMatch = rawUrl.match(/@([^/:?]+)/);
  if (hostMatch?.[1]) {
    dbHost = hostMatch[1];
  }

  let databaseConnected = false;
  if (!demoFallbackActive) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseConnected = true;
    } catch {
      databaseConnected = false;
    }
  }

  const isSupabaseDbHost = dbHost.includes("supabase.co") || dbHost.includes("supabase.com") || dbHost.includes("pooler.supabase.com");

  return NextResponse.json({
    ok: true,
    supabaseAuthConfigured,
    serviceRoleConfigured,
    databaseConnected,
    isSupabaseDbHost,
    dbHost,
    demoFallbackActive,
    readyForProductionSupabase: supabaseAuthConfigured && databaseConnected && isSupabaseDbHost && !demoFallbackActive,
  });
}

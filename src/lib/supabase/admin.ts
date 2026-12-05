import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hasValidSupabaseConfig } from "./sync-user";

export function hasSupabaseServiceRoleConfig(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    hasValidSupabaseConfig() &&
      url &&
      serviceKey &&
      !serviceKey.includes("your-service-role-key") &&
      serviceKey.length > 20,
  );
}

/**
 * Privileged Supabase client using SUPABASE_SERVICE_ROLE_KEY for server-only operations
 * (auth user administration, Storage bucket management, RLS-bypassing ops).
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!hasSupabaseServiceRoleConfig()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateReferralCode } from "@/lib/referral";

export function hasValidSupabaseConfig(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("placeholder.supabase.co"),
  );
}

/**
 * Ensures an authenticated Supabase Auth user has a corresponding `public.users` record
 * in Supabase Postgres (works seamlessly for Email/Password, OAuth, and Admin invites).
 */
export async function syncSupabaseUserToPrisma(
  authUser: Pick<SupabaseUser, "id" | "email" | "user_metadata" | "app_metadata">,
  overrides?: {
    name?: string | null;
    referredById?: string | null;
  },
): Promise<User> {
  const email = (authUser.email || `${authUser.id}@unknown.local`).toLowerCase().trim();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(authUser.id);

  const existing = await prisma.user.findFirst({
    where: isUuid ? { OR: [{ id: authUser.id }, { email }] } : { email },
  });

  if (existing) {
    return existing;
  }

  let referralCode = generateReferralCode();
  for (let i = 0; i < 5; i++) {
    const collision = await prisma.user.findUnique({ where: { referral_code: referralCode } });
    if (!collision) break;
    referralCode = generateReferralCode();
  }

  const metaName =
    overrides?.name ??
    (authUser.user_metadata?.name as string | undefined) ??
    (authUser.user_metadata?.full_name as string | undefined) ??
    null;

  const metaAvatar = (authUser.user_metadata?.avatar_url as string | undefined) ?? null;

  return prisma.user.create({
    data: {
      ...(isUuid ? { id: authUser.id } : {}),
      email,
      name: metaName,
      avatar_url: metaAvatar,
      referral_code: referralCode,
      referred_by_id: overrides?.referredById ?? null,
    },
  });
}

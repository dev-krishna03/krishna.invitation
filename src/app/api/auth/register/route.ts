import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { generateReferralCode } from "@/lib/referral";
import { hasValidSupabaseConfig } from "@/lib/supabase/sync-user";
import { isFrontendDemoMode } from "@/lib/demo-store";
import { isOrgNameAvailable, OrgNameConflictError, upsertCreatorUniqueOrg } from "@/lib/org-name";
import { z } from "zod";

const Body = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(200),
  referralCode: z.string().trim().min(1).max(32).optional(),
  orgName: z.string().trim().min(2).max(80).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { name, email, password, referralCode, orgName } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  // Check unique organization name up-front before creating auth/user records
  if (orgName) {
    const orgCheck = await isOrgNameAvailable(orgName);
    if (!orgCheck.available) {
      return NextResponse.json(
        {
          error: `Organization name "${orgCheck.normalized}" is already taken. Please choose a unique organization name.`,
          code: "ORG_NAME_TAKEN",
        },
        { status: 409 },
      );
    }
  }

  const referredBy = referralCode
    ? await prisma.user.findUnique({ where: { referral_code: referralCode } })
    : null;

  let code = generateReferralCode();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.user.findUnique({ where: { referral_code: code } });
    if (!exists) break;
    code = generateReferralCode();
  }

  const useRealSupabase = hasValidSupabaseConfig() && !isFrontendDemoMode();
  let authUserId: string | undefined;
  let requiresEmailVerification = false;

  if (useRealSupabase) {
    const supabase = await createServerClient();
    const origin = new URL(req.url).origin;
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${origin}/api/auth/callback?next=/dashboard`,
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Sign up failed" },
        { status: 400 },
      );
    }
    authUserId = data.user.id;
    requiresEmailVerification = !data.session;
  } else {
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
    }
  }

  let createdUserId: string;
  try {
    const createdUser = await prisma.user.upsert({
      where: { email: normalizedEmail },
      update: {
        ...(authUserId ? { id: authUserId } : {}),
        name,
        ...(referredBy ? { referred_by_id: referredBy.id } : {}),
      },
      create: {
        ...(authUserId ? { id: authUserId } : {}),
        email: normalizedEmail,
        name,
        referral_code: code,
        referred_by_id: referredBy?.id ?? null,
      },
    });
    createdUserId = createdUser.id;
  } catch (e) {
    if (useRealSupabase && authUserId) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        await admin.auth.admin.deleteUser(authUserId).catch(() => {});
      }
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to create user" },
      { status: 500 },
    );
  }

  let createdOrg: { id: string; name: string; slug: string } | null = null;
  if (orgName) {
    try {
      const res = await upsertCreatorUniqueOrg({
        userId: createdUserId,
        rawName: orgName,
      });
      createdOrg = {
        id: res.organization.id,
        name: res.organization.name,
        slug: res.organization.slug,
      };
    } catch (err) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => {});
      if (err instanceof OrgNameConflictError) {
        return NextResponse.json({ error: err.message, code: "ORG_NAME_TAKEN" }, { status: err.status });
      }
      return NextResponse.json({ error: "Failed to create unique organization" }, { status: 400 });
    }
  }

  if (referredBy) {
    await prisma.user
      .update({
        where: { id: referredBy.id },
        data: { referral_credit: { increment: 1 } },
      })
      .catch(() => {});
  }

  await sendEmail({
    to: normalizedEmail,
    templateId: "welcome",
    params: { name, referralCode: code },
  }).catch(() => {});

  const response = NextResponse.json({
    ok: true,
    requiresEmailVerification,
    user: { id: createdUserId, email: normalizedEmail, name },
    organization: createdOrg,
  });

  if (useRealSupabase) {
    response.cookies.delete("demo_session");
  } else {
    response.cookies.set("demo_session", normalizedEmail, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "lax",
      httpOnly: false,
    });
  }

  return response;
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { mintAdminToken, ADMIN_COOKIE } from "@/lib/admin-access";
import { DEMO_USERS } from "@/lib/demo-data";
import { hasValidSupabaseConfig, syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";
import { isFrontendDemoMode } from "@/lib/demo-store";
import { z } from "zod";

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  // Check demo credentials (Host/Creator, Agency/Company, Super Admin)
  const isDemoHost =
    (normalizedEmail === "demo@krishnaweddings.com" || normalizedEmail === "demo@invites.local") &&
    (password === "krishna2026" || password === "demo1234" || password === "password");

  const isDemoAgency =
    (normalizedEmail === "agency@krishnaweddings.com" || normalizedEmail === "company@krishnaweddings.com") &&
    (password === "agency2026" || password === "krishna2026" || password === "demo1234" || password === "password");

  const isDemoAdmin =
    (normalizedEmail === "admin@krishnaweddings.com" || normalizedEmail === "admin@invites.local") &&
    (password === "admin2026" || password === "admin1234" || password === "password" || password === "123456");

  // Authenticate against real Supabase Auth when configured (unless explicitly running demo mode)
  if (hasValidSupabaseConfig() && !isFrontendDemoMode()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error || !data.user) {
        return NextResponse.json({ error: error?.message || "Invalid email or password" }, { status: 401 });
      }
      const synced = await syncSupabaseUserToPrisma(data.user);
      const response = NextResponse.json({
        ok: true,
        authProvider: "supabase",
        user: {
          id: synced.id,
          email: synced.email,
          name: synced.name,
          role: synced.role,
        },
      });
      response.cookies.delete("demo_session");
      if (synced.role === "SUPER_ADMIN") {
        response.cookies.set(ADMIN_COOKIE, mintAdminToken(), {
          path: "/",
          maxAge: 8 * 60 * 60,
          sameSite: "lax",
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
        });
      }
      return response;
    } catch (err: unknown) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Login failed" },
        { status: 401 },
      );
    }
  }

  if (isDemoHost || isDemoAgency || isDemoAdmin) {
    const targetEmail = isDemoAdmin
      ? "admin@krishnaweddings.com"
      : isDemoAgency
        ? "agency@krishnaweddings.com"
        : "demo@krishnaweddings.com";

    const dbUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: targetEmail },
          {
            email: isDemoAdmin
              ? "admin@invites.local"
              : isDemoAgency
                ? "agency@krishnaweddings.com"
                : "demo@invites.local",
          },
        ],
      },
    });

    const resolvedUser =
      dbUser ?? DEMO_USERS.find((u) => u.email === targetEmail) ?? DEMO_USERS[0];

    const response = NextResponse.json({
      ok: true,
      user: {
        id: resolvedUser.id,
        email: resolvedUser.email || targetEmail,
        name: resolvedUser.name,
        role: resolvedUser.role || (isDemoAdmin ? "SUPER_ADMIN" : isDemoAgency ? "COMPANY_ADMIN" : "USER"),
      },
    });

    // Set demo session cookie (valid for 7 days)
    response.cookies.set("demo_session", resolvedUser.email || targetEmail, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "lax",
      httpOnly: false,
    });

    if (isDemoAdmin) {
      response.cookies.set(ADMIN_COOKIE, mintAdminToken(), {
        path: "/",
        maxAge: 8 * 60 * 60,
        sameSite: "lax",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
      });
    }

    return response;
  }

  // Fallback to Supabase authentication or demo user if configured
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
    if (error || !data.user) {
      return NextResponse.json({ error: error?.message || "Invalid login credentials" }, { status: 401 });
    }
    const synced = await syncSupabaseUserToPrisma(data.user);
    return NextResponse.json({
      ok: true,
      user: { id: synced.id, email: synced.email, name: synced.name, role: synced.role },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 401 },
    );
  }
}

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { LOCALE_COOKIE, normalizeLocale } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

const Body = z.object({
  locale: z.enum(["en", "gu", "hi"]),
});

export async function GET() {
  const jar = await cookies();
  const locale = normalizeLocale(jar.get(LOCALE_COOKIE)?.value);
  return NextResponse.json({ locale });
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Unsupported language. Choose en, gu, or hi." }, { status: 400 });
  }

  const locale = parsed.data.locale;
  const jar = await cookies();
  jar.set(LOCALE_COOKIE, locale, {
    path: "/",
    sameSite: "lax",
    maxAge: 365 * 24 * 60 * 60,
  });

  // Also persist preference to signed-in user record if present
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.id) {
      await prisma.user
        .update({
          where: { id: user.id },
          data: { locale },
        })
        .catch(() => {});
    }
  } catch {
    // Ignore when anonymous visitor
  }

  return NextResponse.json({ ok: true, locale });
}

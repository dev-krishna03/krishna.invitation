import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";
import { LOCALE_COOKIE } from "@/lib/i18n";

const Body = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  locale: z.enum(["en", "gu", "hi"]).optional(),
  preferred_currency: z.enum(["INR", "USD"]).optional(),
});

export async function PUT(req: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid account settings" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.locale !== undefined ? { locale: parsed.data.locale } : {}),
      ...(parsed.data.preferred_currency !== undefined
        ? { preferred_currency: parsed.data.preferred_currency }
        : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      locale: true,
      preferred_currency: true,
      referral_code: true,
      referral_credit: true,
    },
  });

  if (parsed.data.locale) {
    const jar = await cookies();
    jar.set(LOCALE_COOKIE, parsed.data.locale, {
      path: "/",
      sameSite: "lax",
      maxAge: 365 * 24 * 60 * 60,
    });
  }

  return NextResponse.json({ ok: true, user: updated });
}

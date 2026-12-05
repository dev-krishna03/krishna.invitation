import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";
import { getBuyerBillingProfile } from "@/lib/invoice";
import { getUserPrimaryOrganization } from "@/lib/org-name";

const Body = z.object({
  billingName: z.string().trim().min(1).max(120),
  gstin: z.string().trim().max(24).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  state: z.string().trim().max(60).optional().default("Gujarat"),
  phone: z.string().trim().max(24).optional().default(""),
});

export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const [profile, org] = await Promise.all([
    getBuyerBillingProfile(user.id),
    getUserPrimaryOrganization(user.id),
  ]);

  return NextResponse.json({
    ok: true,
    profile: profile ?? {
      billingName: org?.name || user.name || user.email,
      gstin: "",
      address: "",
      state: "Gujarat",
      phone: "",
    },
    organization: org ? { id: org.id, name: org.name, slug: org.slug } : null,
  });
}

export async function PUT(req: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid billing details" }, { status: 400 });
  }

  const key = `billing_profile:${user.id}`;
  const value = {
    billingName: parsed.data.billingName,
    gstin: parsed.data.gstin.toUpperCase(),
    address: parsed.data.address,
    state: parsed.data.state || "Gujarat",
    phone: parsed.data.phone,
  };

  await prisma.siteSetting.upsert({
    where: { key },
    update: {
      value: value as unknown as Prisma.InputJsonValue,
      updated_by_id: user.id,
    },
    create: {
      key,
      value: value as unknown as Prisma.InputJsonValue,
      updated_by_id: user.id,
    },
  });

  return NextResponse.json({ ok: true, profile: value });
}

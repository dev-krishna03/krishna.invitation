import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth-guard";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/slug";

const CreateBody = z.object({
  title: z.string().min(2).max(160),
  slug: z.string().min(2).max(120).optional(),
  summary: z.string().max(400).nullable().optional(),
  content: z.string().min(1),
  version: z.string().min(1).max(32).default("1.0"),
  is_published: z.boolean().default(true),
  effective_at: z.string().optional(),
});

export async function GET() {
  const guard = await requireSuperAdmin();
  if (guard instanceof NextResponse) return guard;

  const policies = await prisma.policy.findMany({
    orderBy: [{ title: "asc" }],
  });
  return NextResponse.json({ policies });
}

export async function POST(req: Request) {
  const guard = await requireSuperAdmin();
  if (guard instanceof NextResponse) return guard;

  const parsed = CreateBody.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid policy details", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const normalizedSlug = slugify(parsed.data.slug || parsed.data.title);
  if (!normalizedSlug) {
    return NextResponse.json({ error: "A valid URL slug is required" }, { status: 400 });
  }

  const existing = await prisma.policy.findUnique({ where: { slug: normalizedSlug } });
  if (existing) {
    return NextResponse.json(
      { error: `A policy with slug "${normalizedSlug}" already exists.` },
      { status: 409 },
    );
  }

  const effectiveAt = parsed.data.effective_at ? new Date(parsed.data.effective_at) : new Date();
  if (Number.isNaN(effectiveAt.getTime())) {
    return NextResponse.json({ error: "Invalid effective date" }, { status: 400 });
  }

  const created = await prisma.policy.create({
    data: {
      slug: normalizedSlug,
      title: parsed.data.title.trim(),
      summary: parsed.data.summary?.trim() || null,
      content: parsed.data.content,
      version: parsed.data.version.trim(),
      is_published: parsed.data.is_published,
      effective_at: effectiveAt,
      updated_by_id: guard.id,
    },
  });

  await logAudit({
    actorId: guard.id,
    action: "policy.create",
    entityType: "Policy",
    entityId: created.id,
    newValue: { slug: created.slug, title: created.title, version: created.version },
  });

  return NextResponse.json({ policy: created }, { status: 201 });
}

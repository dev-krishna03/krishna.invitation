import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth-guard";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/slug";

const Patch = z.object({
  slug: z.string().min(2).max(120).optional(),
  title: z.string().min(1).max(160).optional(),
  summary: z.string().max(400).nullable().optional(),
  content: z.string().optional(),
  version: z.string().min(1).max(32).optional(),
  is_published: z.boolean().optional(),
  effective_at: z.string().optional(),
});

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireSuperAdmin();
  if (guard instanceof NextResponse) return guard;
  const { id } = await ctx.params;
  const parsed = Patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid policy fields" }, { status: 400 });

  const before = await prisma.policy.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Policy not found" }, { status: 404 });

  let nextSlug: string | undefined;
  if (parsed.data.slug !== undefined) {
    nextSlug = slugify(parsed.data.slug);
    if (!nextSlug) return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
    if (nextSlug !== before.slug) {
      const collision = await prisma.policy.findUnique({ where: { slug: nextSlug } });
      if (collision) {
        return NextResponse.json(
          { error: `Slug "${nextSlug}" is already in use.` },
          { status: 409 },
        );
      }
    }
  }

  let effectiveAt: Date | undefined;
  if (parsed.data.effective_at) {
    effectiveAt = new Date(parsed.data.effective_at);
    if (Number.isNaN(effectiveAt.getTime())) {
      return NextResponse.json({ error: "Invalid effective date" }, { status: 400 });
    }
  }

  const updated = await prisma.policy.update({
    where: { id },
    data: {
      ...(nextSlug ? { slug: nextSlug } : {}),
      ...(parsed.data.title !== undefined ? { title: parsed.data.title.trim() } : {}),
      ...(parsed.data.summary !== undefined ? { summary: parsed.data.summary } : {}),
      ...(parsed.data.content !== undefined ? { content: parsed.data.content } : {}),
      ...(parsed.data.version !== undefined ? { version: parsed.data.version.trim() } : {}),
      ...(parsed.data.is_published !== undefined ? { is_published: parsed.data.is_published } : {}),
      ...(effectiveAt ? { effective_at: effectiveAt } : {}),
      updated_by_id: guard.id,
    },
  });
  await logAudit({
    actorId: guard.id,
    action: "policy.update",
    entityType: "Policy",
    entityId: id,
    oldValue: { title: before.title, slug: before.slug, version: before.version, is_published: before.is_published },
    newValue: { title: updated.title, slug: updated.slug, version: updated.version, is_published: updated.is_published },
  });
  return NextResponse.json({ policy: updated });
}

export async function DELETE(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireSuperAdmin();
  if (guard instanceof NextResponse) return guard;
  const { id } = await ctx.params;

  const before = await prisma.policy.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Policy not found" }, { status: 404 });

  await prisma.policy.delete({ where: { id } });
  await logAudit({
    actorId: guard.id,
    action: "policy.delete",
    entityType: "Policy",
    entityId: id,
    oldValue: { slug: before.slug, title: before.title },
  });

  return NextResponse.json({ ok: true });
}

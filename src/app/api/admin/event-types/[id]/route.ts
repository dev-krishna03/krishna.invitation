import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth-guard";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/slug";

const Patch = z.object({
  name: z.string().min(1).max(80).optional(),
  slug: z.string().min(1).max(80).optional(),
  icon: z.string().max(32).nullable().optional(),
  parent_id: z.string().min(1).nullable().optional(),
  is_active: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  sort_order: z.number().int().optional(),
});

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSuperAdmin();
  if (g instanceof NextResponse) return g;
  const { id } = await ctx.params;
  const parsed = Patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid occasion category update" }, { status: 400 });

  const before = await prisma.eventTypeConfig.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Occasion not found" }, { status: 404 });

  if (parsed.data.parent_id !== undefined) {
    const nextParent = parsed.data.parent_id?.trim() || null;
    if (nextParent === id) {
      return NextResponse.json({ error: "A category cannot be its own parent" }, { status: 400 });
    }
    if (nextParent) {
      const parent = await prisma.eventTypeConfig.findUnique({ where: { id: nextParent } });
      if (!parent) return NextResponse.json({ error: "Parent category not found" }, { status: 404 });
      if (parent.parent_id) {
        return NextResponse.json({ error: "Subcategories can only sit under a top-level category" }, { status: 400 });
      }
      const hasChildren = await prisma.eventTypeConfig.count({ where: { parent_id: id } });
      if (hasChildren > 0) {
        return NextResponse.json({ error: "Move or delete subcategories before nesting this category" }, { status: 400 });
      }
    }
  }

  let nextSlug: string | undefined;
  if (parsed.data.slug !== undefined) {
    nextSlug = slugify(parsed.data.slug);
    if (!nextSlug) return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
    if (nextSlug !== before.slug) {
      const dup = await prisma.eventTypeConfig.findUnique({ where: { slug: nextSlug } });
      if (dup) return NextResponse.json({ error: `Slug "${nextSlug}" is already in use` }, { status: 400 });
    }
  }

  const et = await prisma.eventTypeConfig.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
      ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
      ...(parsed.data.icon !== undefined ? { icon: parsed.data.icon } : {}),
      ...(parsed.data.parent_id !== undefined ? { parent_id: parsed.data.parent_id?.trim() || null } : {}),
      ...(parsed.data.is_active !== undefined ? { is_active: parsed.data.is_active } : {}),
      ...(parsed.data.is_featured !== undefined ? { is_featured: parsed.data.is_featured } : {}),
      ...(parsed.data.sort_order !== undefined ? { sort_order: parsed.data.sort_order } : {}),
    },
  });
  await logAudit({ actorId: g.id, action: "event_type.update", entityType: "EventTypeConfig", entityId: id, oldValue: before, newValue: et });
  return NextResponse.json({ eventType: et });
}

export async function DELETE(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSuperAdmin();
  if (g instanceof NextResponse) return g;
  const { id } = await ctx.params;
  const before = await prisma.eventTypeConfig.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const childrenCount = await prisma.eventTypeConfig.count({ where: { parent_id: id } });
  const inUse = await prisma.invitation.count({ where: { event_type: before.slug } });
  if (inUse > 0 || childrenCount > 0) {
    // Soft-deactivate instead of hard delete when in use or holding subcategories.
    await prisma.eventTypeConfig.update({ where: { id }, data: { is_active: false } });
    await logAudit({ actorId: g.id, action: "event_type.deactivate", entityType: "EventTypeConfig", entityId: id, oldValue: before });
    return NextResponse.json({ ok: true, deactivated: true, inUse, childrenCount });
  }
  await prisma.eventTypeConfig.delete({ where: { id } });
  await logAudit({ actorId: g.id, action: "event_type.delete", entityType: "EventTypeConfig", entityId: id, oldValue: before });
  return NextResponse.json({ ok: true });
}

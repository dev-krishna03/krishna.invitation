import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const eventTypes = await prisma.eventTypeConfig.findMany({
    where: { is_active: true },
    orderBy: [{ is_featured: "desc" }, { sort_order: "asc" }],
  });

  const topLevel = eventTypes
    .filter((e) => !e.parent_id)
    .map((cat) => ({
      ...cat,
      subcategories: eventTypes
        .filter((sub) => sub.parent_id === cat.id)
        .sort((a, b) => a.sort_order - b.sort_order),
    }));

  return NextResponse.json({ eventTypes, categories: topLevel });
}

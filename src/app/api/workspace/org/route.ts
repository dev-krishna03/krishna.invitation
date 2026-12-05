import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-guard";
import {
  getUserPrimaryOrganization,
  OrgNameConflictError,
  upsertCreatorUniqueOrg,
} from "@/lib/org-name";
import { logAudit } from "@/lib/audit";

const Body = z.object({
  name: z.string().trim().min(2, "Organization name must be at least 2 characters").max(80),
});

export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const org = await getUserPrimaryOrganization(user.id);
  return NextResponse.json({
    ok: true,
    organization: org ? { id: org.id, name: org.name, slug: org.slug, subscription_status: org.subscription_status } : null,
  });
}

async function handleSaveOrg(req: Request) {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid organization name" },
      { status: 400 },
    );
  }

  try {
    const result = await upsertCreatorUniqueOrg({
      userId: user.id,
      rawName: parsed.data.name,
    });

    await logAudit({
      actorId: user.id,
      action: result.created ? "creator_org.create" : "creator_org.rename",
      entityType: "Organization",
      entityId: result.organization.id,
      newValue: { name: result.organization.name, slug: result.organization.slug },
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      created: result.created,
      organization: result.organization,
      message: result.created
        ? `Organization "${result.organization.name}" claimed successfully!`
        : `Organization updated to "${result.organization.name}".`,
    });
  } catch (err) {
    if (err instanceof OrgNameConflictError) {
      return NextResponse.json(
        { error: err.message, code: "ORG_NAME_TAKEN" },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save organization" },
      { status: 400 },
    );
  }
}

export async function POST(req: Request) {
  return handleSaveOrg(req);
}

export async function PUT(req: Request) {
  return handleSaveOrg(req);
}

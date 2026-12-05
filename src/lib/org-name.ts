import { prisma } from "./prisma";
import { slugify, uniqueSuffix } from "./slug";

export function normalizeOrgName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Checks whether an organization name is unique across all organizations
 * (case-insensitive). Excludes `excludeOrgId` when renaming the caller's own org.
 */
export async function isOrgNameAvailable(
  rawName: string,
  excludeOrgId?: string,
): Promise<{
  available: boolean;
  normalized: string;
  suggestedSlug: string;
  conflictOrgId?: string;
}> {
  const normalized = normalizeOrgName(rawName);
  const suggestedSlug = slugify(normalized);

  if (normalized.length < 2) {
    return { available: false, normalized, suggestedSlug };
  }

  const allOrgs = await prisma.organization.findMany({
    select: { id: true, name: true, slug: true },
  });

  const lower = normalized.toLowerCase();
  const conflict = allOrgs.find(
    (o) =>
      o.id !== excludeOrgId &&
      (o.name.trim().toLowerCase() === lower || (suggestedSlug && o.slug === suggestedSlug)),
  );

  return {
    available: !conflict,
    normalized,
    suggestedSlug,
    conflictOrgId: conflict?.id,
  };
}

export async function getUserPrimaryOrganization(userId: string) {
  const allMemberships = await prisma.orgMember.findMany({
    where: { user_id: userId },
    include: { org: true },
  });
  const owned = allMemberships.find((m) => m.role === "OWNER") ?? allMemberships[0];
  return owned?.org ?? null;
}

export async function upsertCreatorUniqueOrg({
  userId,
  rawName,
  promoteToCompanyAdmin = false,
}: {
  userId: string;
  rawName: string;
  promoteToCompanyAdmin?: boolean;
}) {
  const normalized = normalizeOrgName(rawName);
  if (normalized.length < 2 || normalized.length > 80) {
    throw new OrgNameConflictError("Organization name must be between 2 and 80 characters.", 400);
  }

  const memberships = await prisma.orgMember.findMany({
    where: { user_id: userId },
    include: { org: true },
  });
  const ownedMembership = memberships.find((m) => m.role === "OWNER");

  const check = await isOrgNameAvailable(normalized, ownedMembership?.org_id);
  if (!check.available) {
    throw new OrgNameConflictError(
      `Organization name "${normalized}" is already taken. Please choose a unique studio or organization name.`,
      409,
    );
  }

  let slug = check.suggestedSlug || `studio-${uniqueSuffix()}`;
  const slugConflict = await prisma.organization.findUnique({ where: { slug } });
  if (slugConflict && slugConflict.id !== ownedMembership?.org_id) {
    slug = `${slug}-${uniqueSuffix()}`;
  }

  if (ownedMembership) {
    const updated = await prisma.organization.update({
      where: { id: ownedMembership.org_id },
      data: { name: normalized, slug },
    });
    return { organization: updated, created: false };
  }

  const created = await prisma.organization.create({
    data: {
      name: normalized,
      slug,
      subscription_status: "NONE",
      is_active: true,
    },
  });

  await prisma.orgMember.create({
    data: {
      org_id: created.id,
      user_id: userId,
      role: "OWNER",
      joined_at: new Date(),
    },
  });

  if (promoteToCompanyAdmin) {
    await prisma.user.update({
      where: { id: userId },
      data: { role: "COMPANY_ADMIN" },
    });
  }

  return { organization: created, created: true };
}

export class OrgNameConflictError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserPrimaryOrganization, isOrgNameAvailable } from "@/lib/org-name";

/**
 * GET /api/org/check-name?name=...
 * Checks case-insensitive uniqueness of a creator/company organization name.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawName = url.searchParams.get("name") || "";

  let excludeOrgId: string | undefined;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const ownOrg = await getUserPrimaryOrganization(user.id);
      if (ownOrg) excludeOrgId = ownOrg.id;
    }
  } catch {
    // Public check during registration
  }

  const res = await isOrgNameAvailable(rawName, excludeOrgId);
  return NextResponse.json({
    ok: true,
    ...res,
  });
}

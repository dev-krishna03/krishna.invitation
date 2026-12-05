import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";
import { getUserPrimaryOrganization } from "@/lib/org-name";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ user: null }, { status: 401 });

  const dbUser = await syncSupabaseUserToPrisma(user);
  const org = await getUserPrimaryOrganization(dbUser.id);

  return NextResponse.json({
    user: {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      avatar_url: dbUser.avatar_url,
      locale: dbUser.locale,
      referral_code: dbUser.referral_code,
      referral_credit: dbUser.referral_credit,
    },
    organization: org ? { id: org.id, name: org.name, slug: org.slug } : null,
  });
}

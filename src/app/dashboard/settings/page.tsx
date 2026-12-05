import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";
import { getUserPrimaryOrganization } from "@/lib/org-name";
import { AccountSettingsEditor } from "@/components/dashboard/AccountSettingsEditor";

export const metadata = {
  title: "Account & Billing Settings • Invitation",
};

export default async function AccountSettings() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/settings");

  const dbUser = await syncSupabaseUserToPrisma(user);
  const org = await getUserPrimaryOrganization(dbUser.id);

  return (
    <AccountSettingsEditor
      initialUser={{
        email: dbUser.email,
        name: dbUser.name ?? "Host",
        locale: dbUser.locale ?? "en",
        preferred_currency: dbUser.preferred_currency ?? "INR",
        referral_code: dbUser.referral_code ?? "—",
        referral_credit: dbUser.referral_credit ?? 0,
      }}
      orgName={org?.name || null}
    />
  );
}

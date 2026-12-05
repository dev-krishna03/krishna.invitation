import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { HostDashboardShell } from "@/components/dashboard/HostDashboardShell";
import { getPublicSiteConfig } from "@/lib/public-site";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { normalizeLocale } from "@/lib/i18n";

export const metadata = {
  title: "Host Dashboard • Invitation",
  description: "Manage your digital invitations, guests, and RSVPs.",
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/dashboard");

  const [dbUser, siteConfig] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { locale: true } }),
    getPublicSiteConfig(),
  ]);
  const fallbackLocale = normalizeLocale(dbUser?.locale, siteConfig.defaultLocale);
  const locale = await getActiveRequestLocale(fallbackLocale);

  return (
    <HostDashboardShell
      userEmail={user.email}
      locale={locale}
      enabledLocales={siteConfig.enabledLocales}
    >
      {children}
    </HostDashboardShell>
  );
}

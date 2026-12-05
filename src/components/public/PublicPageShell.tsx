import Link from "next/link";
import { AlertTriangle, Megaphone } from "lucide-react";
import { Navbar } from "@/components/public/Navbar";
import { Footer } from "@/components/public/Footer";
import { getPublicSiteConfig, getPublishedPolicyLinks } from "@/lib/public-site";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { LOCALE_META } from "@/lib/i18n";

export async function PublicPageShell({ children }: { children: React.ReactNode }) {
  const [config, policies] = await Promise.all([
    getPublicSiteConfig(),
    getPublishedPolicyLinks(),
  ]);

  const requestedLocale = await getActiveRequestLocale(config.defaultLocale);
  const locale = config.enabledLocales.includes(requestedLocale)
    ? requestedLocale
    : config.defaultLocale;

  return (
    <div
      lang={locale}
      className={`flex min-h-screen flex-col bg-white text-[#12042F] selection:bg-[#F5F1FE] selection:text-[#6520EE] ${LOCALE_META[locale].fontHintClass}`}
    >
      {config.announcementEnabled && config.announcementText ? (
        <div className="bg-[#6520EE] px-4 py-2 text-center text-xs font-medium text-white">
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-center gap-2">
            <Megaphone className="h-3.5 w-3.5 shrink-0" />
            <span>{config.announcementText}</span>
            {config.announcementHref && config.announcementCta ? (
              <Link
                href={config.announcementHref}
                className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-white/30 no-underline"
              >
                {config.announcementCta}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {config.maintenanceEnabled && config.maintenanceMessage ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-900">
          <div className="mx-auto flex max-w-[1120px] items-center justify-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>{config.maintenanceMessage}</span>
          </div>
        </div>
      ) : null}

      <Navbar
        brandName={config.brandName}
        brandDotPart={config.brandDotPart}
        locale={locale}
        enabledLocales={config.enabledLocales}
      />
      <div className="flex-1">{children}</div>
      <Footer config={config} policies={policies} locale={locale} />
    </div>
  );
}

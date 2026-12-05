import { PublicPageShell } from "@/components/public/PublicPageShell";
import { Reveal } from "@/components/motion/Reveal";
import { ContactFormClient } from "@/components/public/ContactFormClient";
import { getPublicSiteConfig } from "@/lib/public-site";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { getMessages } from "@/lib/i18n";
import { Sparkles, Mail, MessageCircle, Clock, MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact Us • Invitation",
  description: "Get help with custom digital invitations, host plans, agency onboarding, and WhatsApp concierge support.",
};

export default async function ContactPage() {
  const cfg = await getPublicSiteConfig();
  const locale = await getActiveRequestLocale(cfg.defaultLocale);
  const t = getMessages(locale).contact;

  return (
    <PublicPageShell>
      <main className="mx-auto max-w-5xl px-6 py-16">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              <span>{t.badge}</span>
            </div>
            <h1 className="mt-4 font-serif text-3xl font-bold sm:text-5xl text-stone-900">
              {t.heading}
            </h1>
            <p className="mt-3 text-xs sm:text-sm text-stone-600 leading-relaxed">
              {t.subtitle}
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left Info Column */}
          <div className="md:col-span-5 space-y-4">
            <div className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-serif font-bold text-stone-900">{t.emailSupport}</h3>
                  <p className="text-xs text-stone-500">{cfg.supportEmail}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-serif font-bold text-stone-900">{t.whatsappConcierge}</h3>
                  <p className="text-xs text-stone-500">
                    {cfg.whatsappNumber} ({cfg.supportHours})
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Clock className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-serif font-bold text-stone-900">{t.turnaroundTime}</h3>
                  <p className="text-xs text-stone-500">{cfg.responseTimeText}</p>
                </div>
              </div>
            </div>

            {cfg.officeAddress ? (
              <div className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-serif font-bold text-stone-900">{t.studioOffice}</h3>
                    <p className="text-xs text-stone-500">{cfg.officeAddress}</p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Form Column */}
          <div className="md:col-span-7">
            <ContactFormClient locale={locale} />
          </div>
        </div>
      </main>
    </PublicPageShell>
  );
}

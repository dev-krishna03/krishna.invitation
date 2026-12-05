import { getPublicSiteConfig } from "@/lib/public-site";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { getMessages } from "@/lib/i18n";
import { PublicPageShell } from "@/components/public/PublicPageShell";
import { Reveal } from "@/components/motion/Reveal";
import { Sparkles, TreePine, Music } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About Us • Invitation",
  description: "Learn how Invitation helps families and event creators craft immersive, eco-friendly digital celebrations.",
};

export default async function AboutPage() {
  const cfg = await getPublicSiteConfig();
  const locale = await getActiveRequestLocale(cfg.defaultLocale);
  const t = getMessages(locale);
  const displayBrand = `${cfg.brandName}${cfg.brandDotPart}`;

  return (
    <PublicPageShell>
      <main className="mx-auto max-w-4xl px-6 py-16">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              <span>{cfg.aboutBadge}</span>
            </div>
            <h1 className="mt-4 font-serif text-3xl font-bold sm:text-5xl text-stone-900">
              {cfg.aboutTitle}
            </h1>
            <p className="mt-4 text-xs sm:text-sm text-stone-600 leading-relaxed">
              {cfg.aboutSubtitle}
            </p>
          </div>
        </Reveal>

        {/* Stats Grid */}
        <div className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-stone-200/80 bg-white p-5 text-center shadow-sm">
            <div className="font-serif text-3xl font-bold text-rose-700">{cfg.statInvitesSent}</div>
            <div className="mt-1 text-xs text-stone-500 font-medium">{t.about.invitesSent}</div>
          </div>
          <div className="rounded-2xl border border-stone-200/80 bg-white p-5 text-center shadow-sm">
            <div className="font-serif text-3xl font-bold text-amber-600">{cfg.statRsvpsTracked}</div>
            <div className="mt-1 text-xs text-stone-500 font-medium">{t.about.rsvpsTracked}</div>
          </div>
          <div className="rounded-2xl border border-stone-200/80 bg-white p-5 text-center shadow-sm">
            <div className="font-serif text-3xl font-bold text-emerald-700">{cfg.statPaperSaved}</div>
            <div className="mt-1 text-xs text-stone-500 font-medium">{t.about.paperSaved}</div>
          </div>
          <div className="rounded-2xl border border-stone-200/80 bg-white p-5 text-center shadow-sm">
            <div className="font-serif text-3xl font-bold text-stone-800">{cfg.statLanguages}</div>
            <div className="mt-1 text-xs text-stone-500 font-medium">{t.about.languages}</div>
          </div>
        </div>

        {/* Story Section */}
        <div className="mt-14 space-y-6 text-xs sm:text-sm text-stone-700 leading-relaxed rounded-3xl border border-stone-200/80 bg-white p-8 sm:p-12 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-stone-900">
            {t.about.whyWeBuilt} {displayBrand}
          </h2>
          <p className="whitespace-pre-line">{cfg.aboutStory}</p>
          <p className="whitespace-pre-line">{cfg.aboutMission}</p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 pt-6 border-t border-stone-100">
            <div className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <Music className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-serif font-bold text-stone-900">{t.about.musicTitle}</h3>
                <p className="mt-1 text-xs text-stone-500">{t.about.musicDesc}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <TreePine className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-serif font-bold text-stone-900">{t.about.ecoTitle}</h3>
                <p className="mt-1 text-xs text-stone-500">{t.about.ecoDesc}</p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA banner */}
        <div className="mt-14 text-center">
          <Link
            href="/gallery"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-600 to-amber-600 px-6 py-3 text-xs font-bold text-white shadow-md shadow-rose-900/15 hover:brightness-105 transition-all"
          >
            <span>{t.about.exploreCta}</span>
            <Sparkles className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>
    </PublicPageShell>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PublicPageShell } from "@/components/public/PublicPageShell";
import { getPublicSiteConfig } from "@/lib/public-site";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { getMessages } from "@/lib/i18n";
import { Scale, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Legal & Policies • Invitation",
  description: "Read our Terms of Service, Privacy & DPDP Policy, Refund Policy, and Creator Agreements.",
};

export default async function PoliciesIndex() {
  const [policies, cfg] = await Promise.all([
    prisma.policy.findMany({
      where: { is_published: true },
      orderBy: { title: "asc" },
    }),
    getPublicSiteConfig(),
  ]);
  const locale = await getActiveRequestLocale(cfg.defaultLocale);
  const t = getMessages(locale).policies;

  return (
    <PublicPageShell>
      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-stone-700">
            <Scale className="h-3 w-3" />
            {t.badge}
          </div>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-stone-900">
            {t.heading}
          </h1>
          <p className="mt-2 text-sm text-stone-600">{t.subtitle}</p>
        </div>

        {policies.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-stone-200 bg-stone-50 p-10 text-center text-sm text-stone-500">
            {t.empty}
          </div>
        ) : (
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {policies.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/policies/${p.slug}`}
                  className="group block h-full rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-all hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-bold text-stone-900">{p.title}</h3>
                    <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-600">
                      v{p.version}
                    </span>
                  </div>
                  {p.summary ? <p className="mt-1.5 text-xs text-stone-600">{p.summary}</p> : null}
                  <p className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                    {t.readPolicy}
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </PublicPageShell>
  );
}

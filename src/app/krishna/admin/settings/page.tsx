import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getTemplateFeeConfig } from "@/lib/template-fees";
import { getPublicSiteConfig } from "@/lib/public-site";
import { TemplateFeeControlCard } from "@/components/admin/TemplateFeeControlCard";
import { PublicSiteControlCard } from "@/components/admin/PublicSiteControlCard";
import { Scale } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [settings, feeConfig, publicSiteConfig] = await Promise.all([
    prisma.siteSetting.findMany({ orderBy: { key: "asc" } }),
    getTemplateFeeConfig(),
    getPublicSiteConfig(),
  ]);

  return (
    <main className="p-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">
            Site Settings, Public Content &amp; Global Fees
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Control public website branding, announcement banners, About &amp; Contact copy, and global platform fee rules.
          </p>
        </div>
        <Link
          href="/krishna/admin/policies"
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
        >
          <Scale className="h-3.5 w-3.5 text-rose-700" />
          Manage Public Policies
        </Link>
      </div>

      <PublicSiteControlCard initialConfig={publicSiteConfig} />

      <TemplateFeeControlCard initialConfig={feeConfig} />

      <div className="space-y-3">
        <h2 className="font-serif text-base font-bold text-stone-800">All Stored Setting Keys</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {settings.map((s) => (
            <div key={s.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-500">{s.key}</p>
              <pre className="mt-2 max-h-48 overflow-auto text-xs font-mono text-stone-900">
                {JSON.stringify(s.value, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

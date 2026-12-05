import { prisma } from "@/lib/prisma";
import { getTemplateFeeConfig } from "@/lib/template-fees";
import { TemplateFeeControlCard } from "@/components/admin/TemplateFeeControlCard";

export default async function AdminSettingsPage() {
  const [settings, feeConfig] = await Promise.all([
    prisma.siteSetting.findMany({ orderBy: { key: "asc" } }),
    getTemplateFeeConfig(),
  ]);

  return (
    <main className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">Site Settings &amp; Global Fees</h1>
        <p className="mt-1 text-xs text-stone-500">
          Configure platform-wide template creation &amp; explore fees and system parameters.
        </p>
      </div>

      <TemplateFeeControlCard initialConfig={feeConfig} />

      <div className="space-y-3">
        <h2 className="font-serif text-base font-bold text-stone-800">All Platform Setting Keys</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {settings.map((s) => (
            <div key={s.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-500">{s.key}</p>
              <pre className="mt-2 overflow-x-auto text-sm font-mono text-stone-900">
                {JSON.stringify(s.value, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

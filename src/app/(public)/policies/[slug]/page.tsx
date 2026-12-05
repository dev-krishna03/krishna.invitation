import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PublicPageShell } from "@/components/public/PublicPageShell";
import { MarkdownContent } from "@/components/public/MarkdownContent";
import { getPublicSiteConfig } from "@/lib/public-site";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { getMessages } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = await prisma.policy.findUnique({ where: { slug } });
  if (!policy || !policy.is_published) {
    return { title: "Policy Not Found • Invitation" };
  }
  return {
    title: `${policy.title} • Invitation`,
    description: policy.summary ?? `${policy.title} (v${policy.version})`,
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [policy, cfg] = await Promise.all([
    prisma.policy.findUnique({ where: { slug } }),
    getPublicSiteConfig(),
  ]);
  if (!policy || !policy.is_published) notFound();

  const locale = await getActiveRequestLocale(cfg.defaultLocale);
  const t = getMessages(locale).policies;

  const otherPolicies = await prisma.policy.findMany({
    where: { is_published: true, NOT: { slug } },
    select: { slug: true, title: true },
    orderBy: { title: "asc" },
  });

  return (
    <PublicPageShell>
      <main className="mx-auto max-w-3xl px-6 py-12">
        <nav className="text-xs text-stone-500">
          <Link href="/" className="hover:text-stone-900">{t.home}</Link>
          <span className="mx-1 text-stone-300">/</span>
          <Link href="/policies" className="hover:text-stone-900">{t.policies}</Link>
          <span className="mx-1 text-stone-300">/</span>
          <span>{policy.title}</span>
        </nav>

        <header className="mt-6 border-b border-stone-200 pb-6">
          <h1 className="font-serif text-3xl font-bold text-stone-900">{policy.title}</h1>
          {policy.summary ? <p className="mt-2 text-sm text-stone-600">{policy.summary}</p> : null}
          <p className="mt-2 text-xs text-stone-400">
            {t.version} {policy.version} · {t.effective} {policy.effective_at.toISOString().slice(0, 10)}
          </p>
        </header>

        <article className="mt-8">
          <MarkdownContent content={policy.content} />
        </article>

        {otherPolicies.length > 0 ? (
          <aside className="mt-12 rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-500">
              {t.otherPolicies}
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {otherPolicies.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/policies/${p.slug}`}
                    className="inline-flex rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        ) : null}
      </main>
    </PublicPageShell>
  );
}

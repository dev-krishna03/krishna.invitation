import { prisma } from "@/lib/prisma";
import { PoliciesAdmin } from "./PoliciesAdmin";

export const dynamic = "force-dynamic";

export default async function AdminPoliciesPage() {
  const policies = await prisma.policy.findMany({ orderBy: { title: "asc" } });
  return (
    <main className="p-8 space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-stone-900">
          Public Legal Policies &amp; Compliance Docs
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Create, publish, version, preview, or remove public policies served at{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 text-xs">/policies</code> and linked across the website footer.
        </p>
      </div>
      <PoliciesAdmin
        initialPolicies={policies.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          summary: p.summary,
          content: p.content,
          version: p.version,
          is_published: p.is_published,
          effective_at: p.effective_at.toISOString().slice(0, 10),
        }))}
      />
    </main>
  );
}

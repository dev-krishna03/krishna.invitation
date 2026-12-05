import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureCreatorSubscription } from "@/lib/workspace";
import { getTemplateFeeConfig } from "@/lib/template-fees";
import { NewTemplateWizard } from "./NewTemplateWizard";

export default async function NewTemplatePage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/templates/new");

  const sp = await searchParams;
  const [invitations, community, { plan }, currentTemplateCount, feeConfig] = await Promise.all([
    prisma.invitation.findMany({
      where: { user_id: user.id },
      select: { id: true, title: true, event_type: true, created_at: true },
      orderBy: { created_at: "desc" },
    }),
    prisma.template.findMany({
      where: { is_in_marketplace: true, owner_user_id: { not: user.id } },
      select: { id: true, name: true, price: true, currency: true, category: true, owner: { select: { name: true, email: true } } },
      orderBy: { updated_at: "desc" },
      take: 24,
    }),
    ensureCreatorSubscription(user.id),
    prisma.template.count({ where: { owner_user_id: user.id } }),
    getTemplateFeeConfig(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
          Create or Explore Templates
        </h1>
        <p className="mt-1 text-xs text-stone-500">
          Start blank, explore &amp; import from the community marketplace, or save an existing invitation.
        </p>
      </div>

      <NewTemplateWizard
        initialSource={
          sp.source === "community"
            ? "importCommunity"
            : sp.source === "invitation"
              ? "fromInvitation"
              : "blank"
        }
        feeConfig={feeConfig}
        currentTemplateCount={currentTemplateCount}
        planMonthlyPrice={plan.monthly_price}
        planMaxFree={plan.max_templates_free}
        invitations={invitations.map((i) => ({
          id: i.id,
          title: i.title,
          event_type: i.event_type,
          created_at: i.created_at.toISOString(),
        }))}
        community={community.map((c) => ({
          id: c.id,
          name: c.name,
          price: c.price,
          currency: c.currency,
          category: c.category,
          creator: c.owner?.name ?? c.owner?.email ?? "Community creator",
        }))}
      />
    </div>
  );
}

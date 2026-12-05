import { prisma } from "@/lib/prisma";
import { getTemplateFeeConfig } from "@/lib/template-fees";
import { TemplateFeeControlCard } from "@/components/admin/TemplateFeeControlCard";
import { CreatorPlansAdmin } from "./CreatorPlansAdmin";

export default async function AdminCreatorPlansPage() {
  const [plans, feeConfig] = await Promise.all([
    prisma.creatorPlan.findMany({ orderBy: { sort_order: "asc" } }),
    getTemplateFeeConfig(),
  ]);

  return (
    <main className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Creator Plans &amp; Template Fees</h1>
        <p className="mt-1 text-sm text-stone-600">
          Set the pricing tiers, template creation fees, and community explore fees your creators pay.
        </p>
      </div>

      <TemplateFeeControlCard initialConfig={feeConfig} />

      <div>
        <CreatorPlansAdmin
          plans={plans.map((p) => ({
            id: p.id,
            tier: p.tier,
            slug: p.slug,
            name: p.name,
            tagline: p.tagline,
            monthly_price: p.monthly_price,
            yearly_price: p.yearly_price,
            currency: p.currency,
            platform_fee_pct: p.platform_fee_pct,
            max_templates_free: p.max_templates_free,
            extra_template_price: p.extra_template_price,
            max_templates_for_sale: p.max_templates_for_sale,
            max_live_invitations: p.max_live_invitations,
            can_sell: p.can_sell,
            white_label: p.white_label,
            features: (p.features as string[]) ?? [],
            is_active: p.is_active,
          }))}
        />
      </div>
    </main>
  );
}

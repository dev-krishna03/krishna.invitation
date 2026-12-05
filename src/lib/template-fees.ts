import { prisma } from "./prisma";
import { CreatorPlanTier } from "@prisma/client";

export type TemplateFeeMode = "after_free_quota" | "always_charge" | "free";

export type TemplateFeeConfig = {
  freeStartingLimit: number;
  createFeeInr: number;
  exploreFeeInr: number;
  feeMode: TemplateFeeMode;
};

function num(val: unknown, fallback: number): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "" && Number.isFinite(Number(val))) {
    return Number(val);
  }
  return fallback;
}

export async function getTemplateFeeConfig(): Promise<TemplateFeeConfig> {
  const [settings, freePlan] = await Promise.all([
    prisma.siteSetting.findMany({
      where: {
        key: {
          in: [
            "template_create_fee_inr",
            "template_explore_fee_inr",
            "template_fee_mode",
            "free_starting_templates_limit",
          ],
        },
      },
    }),
    prisma.creatorPlan.findFirst({ where: { tier: CreatorPlanTier.FREE } }),
  ]);

  const map = new Map(settings.map((s) => [s.key, s.value]));

  const freeStartingLimit = num(
    map.get("free_starting_templates_limit"),
    freePlan?.max_templates_free ?? 5,
  );
  const createFeeInr = num(
    map.get("template_create_fee_inr"),
    freePlan?.extra_template_price ?? 99,
  );
  const exploreFeeInr = num(map.get("template_explore_fee_inr"), 149);
  const rawMode = String(map.get("template_fee_mode") || "after_free_quota");
  const feeMode: TemplateFeeMode =
    rawMode === "always_charge" || rawMode === "free" ? rawMode : "after_free_quota";

  return {
    freeStartingLimit,
    createFeeInr,
    exploreFeeInr,
    feeMode,
  };
}

export function computeRequiredTemplateFee(
  config: TemplateFeeConfig,
  opts: {
    source: "blank" | "fromInvitation" | "importCommunity";
    currentTemplateCount: number;
    planMonthlyPrice: number;
    planMaxFree: number | null;
  },
): {
  requiredAmountInr: number;
  reason: string;
  isFreeQuotaRemaining: boolean;
} {
  if (config.feeMode === "free") {
    return {
      requiredAmountInr: 0,
      reason: "Platform currently offers free template creation & community exploring.",
      isFreeQuotaRemaining: true,
    };
  }

  const effectiveLimit = opts.planMaxFree ?? config.freeStartingLimit;
  const withinFreeQuota =
    opts.planMonthlyPrice > 0 || opts.currentTemplateCount < effectiveLimit;

  if (opts.source === "importCommunity") {
    if (config.feeMode === "always_charge" || !withinFreeQuota) {
      return {
        requiredAmountInr: Math.max(0, config.exploreFeeInr),
        reason:
          config.feeMode === "always_charge"
            ? `Community Explore & Fork Fee set by Super Admin (₹${config.exploreFeeInr}).`
            : `Free quota (${opts.currentTemplateCount}/${effectiveLimit}) reached — Unlock & Explore community template for ₹${config.exploreFeeInr}.`,
        isFreeQuotaRemaining: false,
      };
    }
    return {
      requiredAmountInr: 0,
      reason: `Free quota active (${opts.currentTemplateCount}/${effectiveLimit} used).`,
      isFreeQuotaRemaining: true,
    };
  }

  // Creating blank or promoting an invitation
  if (config.feeMode === "always_charge") {
    return {
      requiredAmountInr: Math.max(0, config.createFeeInr),
      reason: `Template Creation Fee set by Super Admin (₹${config.createFeeInr} per template).`,
      isFreeQuotaRemaining: false,
    };
  }

  if (!withinFreeQuota) {
    return {
      requiredAmountInr: Math.max(0, config.createFeeInr),
      reason: `Free starter quota (${effectiveLimit} templates) used — Unlock additional template creation for ₹${config.createFeeInr}.`,
      isFreeQuotaRemaining: false,
    };
  }

  return {
    requiredAmountInr: 0,
    reason: `Free template slot (${opts.currentTemplateCount + 1} of ${effectiveLimit}).`,
    isFreeQuotaRemaining: true,
  };
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";
import {
  buildInvoiceFromPayment,
  getBuyerBillingProfile,
  getSellerInvoiceProfile,
  type HydratedPaymentInput,
} from "@/lib/invoice";
import { getUserPrimaryOrganization } from "@/lib/org-name";
import { BillingInvoicesHub } from "@/components/billing/BillingInvoicesHub";

export const metadata = {
  title: "Billing & Tax Invoices • Invitation",
  description: "View GST-compliant tax invoices, receipts, and manage billing details.",
};

export default async function BillingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/billing");

  const dbUser = await syncSupabaseUserToPrisma(user);

  const [payments, seller, buyerProfile, org] = await Promise.all([
    prisma.payment.findMany({
      where: dbUser.role === "SUPER_ADMIN" ? undefined : { user_id: dbUser.id },
      include: {
        user: { select: { id: true, email: true, name: true } },
        org: { select: { id: true, name: true, slug: true } },
        invitation: { select: { id: true, title: true, slug: true } },
        plan: { select: { id: true, name: true, billing_period: true } },
        coupon: { select: { code: true } },
      },
      orderBy: { created_at: "desc" },
      take: 200,
    }),
    getSellerInvoiceProfile(),
    getBuyerBillingProfile(dbUser.id),
    getUserPrimaryOrganization(dbUser.id),
  ]);

  const invoices = await Promise.all(
    payments.map((p) => buildInvoiceFromPayment(p as unknown as HydratedPaymentInput, seller)),
  );

  return (
    <BillingInvoicesHub
      initialInvoices={invoices}
      initialBillingProfile={
        buyerProfile ?? {
          billingName: org?.name || dbUser.name || dbUser.email,
          gstin: "",
          address: "",
          state: "Gujarat",
          phone: "",
        }
      }
      organizationName={org?.name || null}
    />
  );
}

import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { syncSupabaseUserToPrisma } from "@/lib/supabase/sync-user";
import { buildInvoiceFromPayment, type HydratedPaymentInput } from "@/lib/invoice";
import { PrintableTaxInvoice } from "@/components/billing/PrintableTaxInvoice";

export const metadata = {
  title: "Tax Invoice • Invitation",
};

export default async function SingleInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/billing");

  const dbUser = await syncSupabaseUserToPrisma(user);
  const { id } = await params;

  const payment = await prisma.payment.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, name: true } },
      org: { select: { id: true, name: true, slug: true } },
      invitation: { select: { id: true, title: true, slug: true } },
      plan: { select: { id: true, name: true, billing_period: true } },
      coupon: { select: { code: true } },
    },
  });

  if (!payment) notFound();

  let hasOrgAccess = false;
  if (payment.org_id) {
    const member = await prisma.orgMember.findFirst({
      where: { org_id: payment.org_id, user_id: dbUser.id },
    });
    hasOrgAccess = Boolean(member);
  }

  if (payment.user_id !== dbUser.id && !hasOrgAccess && dbUser.role !== "SUPER_ADMIN") {
    notFound();
  }

  const invoice = await buildInvoiceFromPayment(payment as unknown as HydratedPaymentInput);

  return (
    <PrintableTaxInvoice
      invoice={invoice}
      backHref={dbUser.role === "SUPER_ADMIN" ? "/krishna/admin/payments" : "/dashboard/billing"}
    />
  );
}

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildInvoiceFromPayment, type HydratedPaymentInput } from "@/lib/invoice";
import { PrintableTaxInvoice } from "@/components/billing/PrintableTaxInvoice";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Tax Invoice • Invitation",
};

export default async function AdminSingleInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const invoice = await buildInvoiceFromPayment(payment as unknown as HydratedPaymentInput);

  return (
    <div className="py-2">
      <PrintableTaxInvoice invoice={invoice} backHref="/krishna/admin/payments" />
    </div>
  );
}

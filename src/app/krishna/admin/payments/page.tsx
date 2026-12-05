import { prisma } from "@/lib/prisma";
import {
  buildInvoiceFromPayment,
  getSellerInvoiceProfile,
  type HydratedPaymentInput,
} from "@/lib/invoice";
import { AdminPaymentsManager } from "@/components/admin/AdminPaymentsManager";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const [payments, seller] = await Promise.all([
    prisma.payment.findMany({
      include: {
        user: { select: { id: true, email: true, name: true } },
        org: { select: { id: true, name: true, slug: true } },
        invitation: { select: { id: true, title: true, slug: true } },
        plan: { select: { id: true, name: true, billing_period: true } },
        coupon: { select: { code: true } },
      },
      orderBy: { created_at: "desc" },
      take: 250,
    }),
    getSellerInvoiceProfile(),
  ]);

  const invoices = await Promise.all(
    payments.map((p) => buildInvoiceFromPayment(p as unknown as HydratedPaymentInput, seller)),
  );

  return <AdminPaymentsManager initialInvoices={invoices} initialSeller={seller} />;
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";
import {
  buildInvoiceFromPayment,
  getSellerInvoiceProfile,
  type HydratedPaymentInput,
} from "@/lib/invoice";

export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const [payments, seller] = await Promise.all([
    prisma.payment.findMany({
      where: user.role === "SUPER_ADMIN" ? undefined : { user_id: user.id },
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
  ]);

  const invoices = await Promise.all(
    payments.map((p) => buildInvoiceFromPayment(p as unknown as HydratedPaymentInput, seller)),
  );

  const summary = {
    totalInvoices: invoices.length,
    paidCount: invoices.filter((i) => i.status === "SUCCESS").length,
    refundedCount: invoices.filter((i) => i.status === "REFUNDED").length,
    totalPaidInr: invoices
      .filter((i) => i.status === "SUCCESS" && i.currency === "INR")
      .reduce((sum, i) => sum + i.totalAmount, 0),
    totalGstInr: invoices
      .filter((i) => i.status === "SUCCESS" && i.currency === "INR")
      .reduce((sum, i) => sum + i.cgstAmount + i.sgstAmount + i.igstAmount, 0),
  };

  return NextResponse.json({ ok: true, invoices, summary });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth-guard";
import { getProvider } from "@/lib/payments";
import type { RefundResult } from "@/lib/payments/types";
import { isFrontendDemoMode } from "@/lib/demo-store";
import { logAudit } from "@/lib/audit";

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSuperAdmin();
  if (g instanceof NextResponse) return g;
  const { id } = await ctx.params;
  const payment = await prisma.payment.findUnique({ where: { id } });
  if (!payment || payment.status !== "SUCCESS" || !payment.gateway_payment_id) {
    return NextResponse.json({ error: "Refund not allowed for this payment state" }, { status: 400 });
  }

  const isSimulatedPayment =
    isFrontendDemoMode() ||
    payment.gateway_payment_id.startsWith("pay_demo_") ||
    payment.gateway_payment_id.startsWith("pay_tpl_");

  let refund: RefundResult;
  if (isSimulatedPayment) {
    refund = {
      id: `rfnd_demo_${Date.now()}`,
      status: "SUCCESS",
      amount: payment.amount,
    };
  } else {
    try {
      const provider = await getProvider(payment.gateway);
      refund = await provider.processRefund(payment.gateway_payment_id, payment.amount);
    } catch (err: unknown) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Gateway refund request failed" },
        { status: 502 },
      );
    }
  }

  await prisma.payment.update({
    where: { id },
    data: { status: refund.status === "SUCCESS" ? "REFUNDED" : payment.status },
  });
  await logAudit({
    actorId: g.id,
    action: "payment.refund",
    entityType: "Payment",
    entityId: id,
    newValue: refund,
  });
  return NextResponse.json({ ok: true, refund });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth-guard";
import { hasAdminCookie } from "@/lib/admin-access";
import {
  buildInvoiceFromPayment,
  buildPrintableInvoiceHtml,
  type HydratedPaymentInput,
} from "@/lib/invoice";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const viaAdminCookie = await hasAdminCookie();
  const user = viaAdminCookie ? null : await requireUser();
  if (user instanceof NextResponse) return user;

  const { id } = await ctx.params;
  const url = new URL(req.url);
  const format = url.searchParams.get("format") || "json";
  const download = url.searchParams.get("download") === "1";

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

  if (!payment) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  if (!viaAdminCookie && user) {
    let hasOrgAccess = false;
    if (payment.org_id) {
      const member = await prisma.orgMember.findFirst({
        where: { org_id: payment.org_id, user_id: user.id },
      });
      hasOrgAccess = Boolean(member);
    }

    if (payment.user_id !== user.id && !hasOrgAccess && user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const invoice = await buildInvoiceFromPayment(payment as unknown as HydratedPaymentInput);

  if (format === "html") {
    const html = buildPrintableInvoiceHtml(invoice);
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        ...(download
          ? { "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.html"` }
          : {}),
      },
    });
  }

  return NextResponse.json({ ok: true, invoice });
}

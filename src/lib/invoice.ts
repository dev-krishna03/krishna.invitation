import { prisma } from "./prisma";
import { getUserPrimaryOrganization } from "./org-name";

export interface SellerInvoiceProfile {
  legalName: string;
  gstin: string;
  pan: string;
  sacCode: string;
  state: string;
  address: string;
  email: string;
  website: string;
}

export interface BuyerBillingProfile {
  billingName: string;
  gstin?: string;
  address?: string;
  state?: string;
  phone?: string;
}

export interface InvoiceLineItem {
  description: string;
  sacCode: string;
  qty: number;
  unitPrice: number;
  amount: number;
}

export interface TaxInvoiceVM {
  id: string;
  paymentId: string;
  invoiceNumber: string;
  issuedAt: string;
  status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
  gateway: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  currency: string;
  seller: SellerInvoiceProfile;
  buyer: {
    userId: string;
    name: string;
    email: string;
    orgName: string | null;
    orgSlug: string | null;
    gstin: string | null;
    address: string | null;
    state: string;
  };
  lineItems: InvoiceLineItem[];
  grossSubtotal: number;
  discountAmount: number;
  couponCode: string | null;
  taxableValue: number;
  gstRatePct: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  notes: string;
}

export const DEFAULT_SELLER_PROFILE: SellerInvoiceProfile = {
  legalName: "Krishna Invitations Technologies Pvt. Ltd.",
  gstin: "24AABCK7890F1Z5",
  pan: "AABCK7890F",
  sacCode: "998314",
  state: "Gujarat",
  address: "402, Royal Icon Trade Center, SG Highway, Ahmedabad, Gujarat 380054, India",
  email: "billing@krishnaweddings.com",
  website: "https://krishnaweddings.com",
};

export async function getSellerInvoiceProfile(): Promise<SellerInvoiceProfile> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: "invoice_company_profile" },
    });
    const raw = (row?.value ?? {}) as Partial<SellerInvoiceProfile>;
    return {
      legalName: raw.legalName || DEFAULT_SELLER_PROFILE.legalName,
      gstin: raw.gstin || DEFAULT_SELLER_PROFILE.gstin,
      pan: raw.pan || DEFAULT_SELLER_PROFILE.pan,
      sacCode: raw.sacCode || DEFAULT_SELLER_PROFILE.sacCode,
      state: raw.state || DEFAULT_SELLER_PROFILE.state,
      address: raw.address || DEFAULT_SELLER_PROFILE.address,
      email: raw.email || DEFAULT_SELLER_PROFILE.email,
      website: raw.website || DEFAULT_SELLER_PROFILE.website,
    };
  } catch {
    return DEFAULT_SELLER_PROFILE;
  }
}

export async function getBuyerBillingProfile(userId: string): Promise<BuyerBillingProfile | null> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: `billing_profile:${userId}` },
    });
    if (!row?.value || typeof row.value !== "object" || Array.isArray(row.value)) return null;
    return row.value as unknown as BuyerBillingProfile;
  } catch {
    return null;
  }
}

export function makeInvoiceNumber(paymentId: string, createdAt: Date, existing?: unknown): string {
  if (typeof existing === "string" && existing.trim().length > 0) {
    return existing.trim();
  }
  const yr = createdAt.getUTCFullYear();
  const mo = String(createdAt.getUTCMonth() + 1).padStart(2, "0");
  const suffix = paymentId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase().padStart(6, "0");
  return `INV-KI-${yr}${mo}-${suffix}`;
}

export type HydratedPaymentInput = {
  id: string;
  user_id: string;
  gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  amount: number;
  currency: string;
  status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
  discount_amount: number;
  metadata: unknown;
  created_at: Date;
  user?: { id: string; email: string; name: string | null } | null;
  org?: { id: string; name: string; slug: string } | null;
  invitation?: { id: string; title: string; slug: string } | null;
  plan?: { id: string; name: string; billing_period?: string } | null;
  coupon?: { code: string } | null;
};

export async function buildInvoiceFromPayment(
  payment: HydratedPaymentInput,
  sellerOverride?: SellerInvoiceProfile,
): Promise<TaxInvoiceVM> {
  const seller = sellerOverride ?? (await getSellerInvoiceProfile());
  const buyerProfile = await getBuyerBillingProfile(payment.user_id);
  const org = payment.org ?? (await getUserPrimaryOrganization(payment.user_id));

  const meta = (payment.metadata && typeof payment.metadata === "object" ? payment.metadata : {}) as Record<
    string,
    unknown
  >;

  const invoiceNumber = makeInvoiceNumber(payment.id, payment.created_at, meta.invoice_number);

  let description = "Digital Invitation Platform Service";
  if (payment.invitation?.title) {
    description = meta.plan
      ? `${payment.invitation.title} (${String(meta.plan)})`
      : `Invitation Activation — ${payment.invitation.title}`;
  } else if (payment.plan?.name) {
    description = `${payment.plan.name}${payment.plan.billing_period ? ` (${payment.plan.billing_period})` : ""} Plan`;
  } else if (meta.kind === "TEMPLATE_EXPLORE_FEE") {
    description = `Creator Community Template Fork Fee${meta.template_name ? ` — ${String(meta.template_name)}` : ""}`;
  } else if (meta.kind === "TEMPLATE_CREATE_FEE") {
    description = `Creator Studio Template Creation Fee${meta.template_name ? ` — ${String(meta.template_name)}` : ""}`;
  } else if (typeof meta.plan === "string" && meta.plan) {
    description = meta.plan;
  }

  const totalAmount = Math.max(0, Number(payment.amount || 0));
  const discountAmount = Math.max(0, Number(payment.discount_amount || 0));
  const grossSubtotal = totalAmount + discountAmount;

  const isInr = (payment.currency || "INR").toUpperCase() === "INR";
  const buyerState = (buyerProfile?.state || seller.state).trim();
  const isIntraState = buyerState.toLowerCase() === seller.state.toLowerCase();

  let gstRatePct = 0;
  let taxableValue = totalAmount;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (isInr && totalAmount > 0) {
    gstRatePct = 18;
    taxableValue = Math.round(totalAmount / 1.18);
    const totalTax = totalAmount - taxableValue;
    if (isIntraState) {
      cgstAmount = Math.floor(totalTax / 2);
      sgstAmount = totalTax - cgstAmount;
    } else {
      igstAmount = totalTax;
    }
  }

  const lineItems: InvoiceLineItem[] = [
    {
      description,
      sacCode: seller.sacCode,
      qty: 1,
      unitPrice: taxableValue + discountAmount,
      amount: taxableValue + discountAmount,
    },
  ];

  const statusNote =
    payment.status === "REFUNDED"
      ? "This invoice has been refunded in full via the original payment gateway."
      : payment.status === "SUCCESS"
        ? "Computer-generated Tax Invoice. Payment received with thanks."
        : "Proforma Tax Invoice — awaiting payment confirmation.";

  return {
    id: payment.id,
    paymentId: payment.id,
    invoiceNumber,
    issuedAt: payment.created_at.toISOString(),
    status: payment.status,
    gateway: payment.gateway,
    gatewayOrderId: payment.gateway_order_id,
    gatewayPaymentId: payment.gateway_payment_id,
    currency: (payment.currency || "INR").toUpperCase(),
    seller,
    buyer: {
      userId: payment.user_id,
      name: buyerProfile?.billingName || payment.user?.name || payment.user?.email || "Valued Host",
      email: payment.user?.email || "host@krishnaweddings.com",
      orgName: org?.name || null,
      orgSlug: org?.slug || null,
      gstin: buyerProfile?.gstin?.trim() || null,
      address: buyerProfile?.address?.trim() || null,
      state: buyerState,
    },
    lineItems,
    grossSubtotal,
    discountAmount,
    couponCode: payment.coupon?.code || null,
    taxableValue,
    gstRatePct,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalAmount,
    notes: statusNote,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMoney(amount: number, currency: string): string {
  const sym = currency === "USD" ? "$" : "₹";
  return `${sym}${amount.toLocaleString("en-IN")}`;
}

export function buildPrintableInvoiceHtml(inv: TaxInvoiceVM): string {
  const dateStr = new Date(inv.issuedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const rowsHtml = inv.lineItems
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(item.description)}</strong></td>
        <td class="mono">${escapeHtml(item.sacCode)}</td>
        <td class="right">${item.qty}</td>
        <td class="right">${formatMoney(item.unitPrice, inv.currency)}</td>
        <td class="right">${formatMoney(item.amount, inv.currency)}</td>
      </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escapeHtml(inv.invoiceNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 32px; background: #faf9fd; color: #12042f; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e5d9fc; border-radius: 16px; padding: 36px; box-shadow: 0 8px 30px rgba(18,4,47,0.06); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #f5f1fe; padding-bottom: 24px; gap: 24px; }
    .brand { font-size: 22px; font-weight: 800; color: #12042f; }
    .brand span { color: #6520ee; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
    .status-SUCCESS { background: #dcfce7; color: #166534; }
    .status-REFUNDED { background: #fee2e2; color: #991b1b; }
    .status-PENDING { background: #fef3c7; color: #92400e; }
    .status-FAILED { background: #f3f4f6; color: #374151; }
    .meta { text-align: right; font-size: 12px; line-height: 1.6; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 24px 0; font-size: 12px; line-height: 1.6; }
    .box { background: #faf9fd; border: 1px solid #ede4fd; border-radius: 12px; padding: 14px 16px; }
    .box h4 { margin: 0 0 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #7a7387; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
    th { text-align: left; padding: 10px 12px; background: #12042f; color: #fff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; }
    td { padding: 12px; border-bottom: 1px solid #f1ecf9; vertical-align: top; }
    .right { text-align: right; }
    .totals { margin-top: 20px; margin-left: auto; width: 320px; font-size: 12px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e5d9fc; }
    .totals-final { font-size: 15px; font-weight: 800; color: #6520ee; border-top: 2px solid #12042f; border-bottom: none; padding-top: 10px; margin-top: 4px; }
    .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #eee; display: flex; justify-content: space-between; font-size: 11px; color: #7a7387; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; box-shadow: none; padding: 16px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">krishna<span>.</span>invitation</div>
        <div style="font-size:12px;color:#555;margin-top:4px;">${escapeHtml(inv.seller.legalName)}</div>
        <div style="font-size:11px;color:#7a7387;margin-top:2px;">GSTIN: <span class="mono">${escapeHtml(inv.seller.gstin)}</span> · PAN: <span class="mono">${escapeHtml(inv.seller.pan)}</span></div>
      </div>
      <div class="meta">
        <div style="font-size:18px;font-weight:800;letter-spacing:-0.02em;">TAX INVOICE</div>
        <div>Invoice #: <strong class="mono">${escapeHtml(inv.invoiceNumber)}</strong></div>
        <div>Date: <strong>${escapeHtml(dateStr)}</strong></div>
        <div style="margin-top:6px;"><span class="badge status-${escapeHtml(inv.status)}">${escapeHtml(inv.status)}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h4>Billed By (Supplier)</h4>
        <div><strong>${escapeHtml(inv.seller.legalName)}</strong></div>
        <div>${escapeHtml(inv.seller.address)}</div>
        <div>State: ${escapeHtml(inv.seller.state)} · Email: ${escapeHtml(inv.seller.email)}</div>
      </div>
      <div class="box">
        <h4>Billed To (Recipient)</h4>
        <div><strong>${escapeHtml(inv.buyer.name)}</strong></div>
        ${inv.buyer.orgName ? `<div>Studio / Org: <strong>${escapeHtml(inv.buyer.orgName)}</strong></div>` : ""}
        <div>Email: ${escapeHtml(inv.buyer.email)}</div>
        ${inv.buyer.gstin ? `<div>Buyer GSTIN: <strong class="mono">${escapeHtml(inv.buyer.gstin)}</strong></div>` : ""}
        ${inv.buyer.address ? `<div>${escapeHtml(inv.buyer.address)}</div>` : ""}
        <div>Place of Supply: ${escapeHtml(inv.buyer.state)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:40px;">#</th>
          <th>Service Description</th>
          <th style="width:90px;">HSN/SAC</th>
          <th class="right" style="width:60px;">Qty</th>
          <th class="right" style="width:110px;">Unit Price</th>
          <th class="right" style="width:120px;">Amount</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Taxable Value</span><span class="mono">${formatMoney(inv.taxableValue, inv.currency)}</span></div>
      ${inv.discountAmount > 0 ? `<div class="totals-row" style="color:#047857;"><span>Coupon Discount ${inv.couponCode ? `(${escapeHtml(inv.couponCode)})` : ""}</span><span class="mono">-${formatMoney(inv.discountAmount, inv.currency)}</span></div>` : ""}
      ${inv.cgstAmount > 0 ? `<div class="totals-row"><span>CGST (9%)</span><span class="mono">${formatMoney(inv.cgstAmount, inv.currency)}</span></div>` : ""}
      ${inv.sgstAmount > 0 ? `<div class="totals-row"><span>SGST (9%)</span><span class="mono">${formatMoney(inv.sgstAmount, inv.currency)}</span></div>` : ""}
      ${inv.igstAmount > 0 ? `<div class="totals-row"><span>IGST (18%)</span><span class="mono">${formatMoney(inv.igstAmount, inv.currency)}</span></div>` : ""}
      <div class="totals-row totals-final"><span>Total Paid</span><span class="mono">${formatMoney(inv.totalAmount, inv.currency)}</span></div>
    </div>

    <div class="footer">
      <div>
        <div>Gateway: <strong>${escapeHtml(inv.gateway)}</strong> · Payment Ref: <span class="mono">${escapeHtml(inv.gatewayPaymentId || inv.gatewayOrderId || inv.paymentId)}</span></div>
        <div style="margin-top:4px;">${escapeHtml(inv.notes)}</div>
      </div>
      <div style="text-align:right;">
        <div><strong>Authorized Signatory</strong></div>
        <div>${escapeHtml(inv.seller.legalName)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

"use client";

import Link from "next/link";
import { Printer, Download, ArrowLeft, CheckCircle2, RotateCcw, Clock } from "lucide-react";
import type { TaxInvoiceVM } from "@/lib/invoice";

function formatMoney(amount: number, currency: string) {
  const sym = currency === "USD" ? "$" : "₹";
  return `${sym}${amount.toLocaleString("en-IN")}`;
}

export function PrintableTaxInvoice({
  invoice,
  backHref = "/dashboard/billing",
}: {
  invoice: TaxInvoiceVM;
  backHref?: string;
}) {
  const dateStr = new Date(invoice.issuedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const statusTone =
    invoice.status === "SUCCESS"
      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
      : invoice.status === "REFUNDED"
        ? "bg-rose-100 text-rose-800 border-rose-200"
        : "bg-amber-100 text-amber-800 border-amber-200";

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Toolbar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Invoices</span>
        </Link>

        <div className="flex items-center gap-2">
          <a
            href={`/api/invoices/${invoice.id}?format=html&download=1`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D9FC] bg-white px-3.5 py-2 text-xs font-bold text-[#12042F] hover:bg-[#F5F1FE]"
          >
            <Download className="h-3.5 w-3.5 text-[#6520EE]" />
            <span>Download HTML Receipt</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6520EE] hover:bg-[#5218c5] px-4 py-2 text-xs font-bold text-white shadow-xs cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* GST Tax Invoice Paper */}
      <div className="rounded-3xl border border-[#E5D9FC] bg-white p-6 sm:p-10 shadow-sm print:border-none print:shadow-none print:p-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-stone-100 pb-6">
          <div>
            <div className="text-xl font-extrabold tracking-tight text-[#12042F]">
              krishna<span className="text-[#6520EE]">.</span>invitation
            </div>
            <p className="mt-1 text-xs font-semibold text-stone-700">{invoice.seller.legalName}</p>
            <p className="mt-0.5 text-[11px] text-stone-500 font-mono">
              GSTIN: {invoice.seller.gstin} · PAN: {invoice.seller.pan}
            </p>
          </div>

          <div className="sm:text-right space-y-1">
            <h1 className="text-lg font-extrabold uppercase tracking-wider text-[#12042F]">
              Tax Invoice
            </h1>
            <p className="text-xs text-stone-600">
              Invoice #: <strong className="font-mono text-[#12042F]">{invoice.invoiceNumber}</strong>
            </p>
            <p className="text-xs text-stone-600">
              Issued Date: <strong>{dateStr}</strong>
            </p>
            <div className="pt-1">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusTone}`}>
                {invoice.status === "SUCCESS" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : invoice.status === "REFUNDED" ? (
                  <RotateCcw className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                {invoice.status}
              </span>
            </div>
          </div>
        </div>

        {/* Supplier & Recipient Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6">
          <div className="rounded-2xl border border-[#EDE4FD] bg-[#FAF9FD] p-4 space-y-1 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Billed By (Supplier)
            </span>
            <p className="font-bold text-[#12042F]">{invoice.seller.legalName}</p>
            <p className="text-stone-600 leading-relaxed">{invoice.seller.address}</p>
            <p className="text-stone-500">
              State: <strong>{invoice.seller.state}</strong> · {invoice.seller.email}
            </p>
          </div>

          <div className="rounded-2xl border border-[#EDE4FD] bg-[#FAF9FD] p-4 space-y-1 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Billed To (Recipient)
            </span>
            <p className="font-bold text-[#12042F]">{invoice.buyer.name}</p>
            {invoice.buyer.orgName && (
              <p className="text-[#6520EE] font-semibold">
                Organization: {invoice.buyer.orgName}
              </p>
            )}
            <p className="text-stone-600">{invoice.buyer.email}</p>
            {invoice.buyer.gstin && (
              <p className="font-mono text-[11px] text-stone-800">
                Buyer GSTIN: <strong>{invoice.buyer.gstin}</strong>
              </p>
            )}
            {invoice.buyer.address && (
              <p className="text-stone-600 leading-relaxed">{invoice.buyer.address}</p>
            )}
            <p className="text-stone-500">Place of Supply: {invoice.buyer.state}</p>
          </div>
        </div>

        {/* Line Items */}
        <div className="overflow-x-auto rounded-2xl border border-stone-200">
          <table className="w-full text-xs">
            <thead className="bg-[#12042F] text-white uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Service Description</th>
                <th className="px-4 py-3 text-left">HSN / SAC</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Taxable Rate</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {invoice.lineItems.map((item, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-3.5 text-stone-500">{idx + 1}</td>
                  <td className="px-4 py-3.5 font-semibold text-[#12042F]">{item.description}</td>
                  <td className="px-4 py-3.5 font-mono text-stone-600">{item.sacCode}</td>
                  <td className="px-4 py-3.5 text-right">{item.qty}</td>
                  <td className="px-4 py-3.5 text-right font-mono">
                    {formatMoney(item.unitPrice, invoice.currency)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold text-[#12042F]">
                    {formatMoney(item.amount, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 flex flex-col sm:flex-row justify-between gap-6 items-start">
          <div className="text-[11px] text-stone-500 space-y-1 max-w-sm">
            <p>
              Payment Gateway: <strong className="text-stone-800">{invoice.gateway}</strong>
            </p>
            <p className="font-mono break-all">
              Ref: {invoice.gatewayPaymentId || invoice.gatewayOrderId || invoice.paymentId}
            </p>
            <p className="pt-1 text-stone-600">{invoice.notes}</p>
          </div>

          <div className="w-full sm:w-72 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-dashed border-stone-200">
              <span className="text-stone-600">Taxable Value</span>
              <span className="font-mono font-semibold">
                {formatMoney(invoice.taxableValue, invoice.currency)}
              </span>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between py-1 border-b border-dashed border-stone-200 text-emerald-700 font-semibold">
                <span>Discount {invoice.couponCode ? `(${invoice.couponCode})` : ""}</span>
                <span className="font-mono">
                  -{formatMoney(invoice.discountAmount, invoice.currency)}
                </span>
              </div>
            )}
            {invoice.cgstAmount > 0 && (
              <div className="flex justify-between py-1 border-b border-dashed border-stone-200">
                <span className="text-stone-600">CGST (9%)</span>
                <span className="font-mono">
                  {formatMoney(invoice.cgstAmount, invoice.currency)}
                </span>
              </div>
            )}
            {invoice.sgstAmount > 0 && (
              <div className="flex justify-between py-1 border-b border-dashed border-stone-200">
                <span className="text-stone-600">SGST (9%)</span>
                <span className="font-mono">
                  {formatMoney(invoice.sgstAmount, invoice.currency)}
                </span>
              </div>
            )}
            {invoice.igstAmount > 0 && (
              <div className="flex justify-between py-1 border-b border-dashed border-stone-200">
                <span className="text-stone-600">IGST (18%)</span>
                <span className="font-mono">
                  {formatMoney(invoice.igstAmount, invoice.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t-2 border-[#12042F] text-sm font-extrabold text-[#6520EE]">
              <span>Total Paid</span>
              <span className="font-mono">{formatMoney(invoice.totalAmount, invoice.currency)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

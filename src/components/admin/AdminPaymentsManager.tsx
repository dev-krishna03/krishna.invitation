"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  IndianRupee,
  Receipt,
  RotateCcw,
  Save,
  Search,
  Settings2,
} from "lucide-react";
import type { SellerInvoiceProfile, TaxInvoiceVM } from "@/lib/invoice";

function formatMoney(amount: number, currency: string) {
  const sym = currency.toUpperCase() === "USD" ? "$" : "₹";
  return `${sym}${amount.toLocaleString("en-IN")}`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function AdminPaymentsManager({
  initialInvoices,
  initialSeller,
}: {
  initialInvoices: TaxInvoiceVM[];
  initialSeller: SellerInvoiceProfile;
}) {
  const [invoices, setInvoices] = useState<TaxInvoiceVM[]>(initialInvoices);
  const [seller, setSeller] = useState<SellerInvoiceProfile>(initialSeller);
  const [showSellerEditor, setShowSellerEditor] = useState(false);
  const [savingSeller, setSavingSeller] = useState(false);
  const [refundingId, setRefundingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [gatewayFilter, setGatewayFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const kpis = useMemo(() => {
    const paid = invoices.filter((inv) => inv.status === "SUCCESS");
    const refunded = invoices.filter((inv) => inv.status === "REFUNDED");
    const inrPaid = paid.filter((inv) => inv.currency.toUpperCase() === "INR");
    const totalRevenueInr = inrPaid.reduce((acc, inv) => acc + inv.totalAmount, 0);
    const totalGstInr = inrPaid.reduce(
      (acc, inv) => acc + inv.cgstAmount + inv.sgstAmount + inv.igstAmount,
      0,
    );
    const refundedInr = refunded
      .filter((inv) => inv.currency.toUpperCase() === "INR")
      .reduce((acc, inv) => acc + inv.totalAmount, 0);

    return {
      totalInvoices: invoices.length,
      paidCount: paid.length,
      refundedCount: refunded.length,
      totalRevenueInr,
      totalGstInr,
      refundedInr,
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (gatewayFilter !== "ALL" && inv.gateway.toUpperCase() !== gatewayFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && inv.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        inv.invoiceNumber,
        inv.paymentId,
        inv.buyer.email,
        inv.buyer.name,
        inv.buyer.orgName ?? "",
        inv.buyer.gstin ?? "",
        inv.gatewayPaymentId ?? "",
        inv.lineItems.map((l) => l.description).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [invoices, query, gatewayFilter, statusFilter]);

  async function handleSaveSeller(e: React.FormEvent) {
    e.preventDefault();
    setSavingSeller(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "invoice_company_profile",
          value: seller,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: "err", text: data.error || "Failed to save seller GST header" });
        return;
      }
      setInvoices((prev) =>
        prev.map((inv) => ({
          ...inv,
          seller,
        })),
      );
      setFeedback({
        kind: "ok",
        text: "Seller GSTIN & Tax Invoice header updated for all issued invoices.",
      });
      setShowSellerEditor(false);
    } catch {
      setFeedback({ kind: "err", text: "Network error while saving seller GST profile." });
    } finally {
      setSavingSeller(false);
    }
  }

  async function handleRefund(inv: TaxInvoiceVM) {
    if (inv.status !== "SUCCESS" || !inv.gatewayPaymentId) return;
    setRefundingId(inv.paymentId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/payments/${inv.paymentId}/refund`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          kind: "err",
          text: data.error || `Could not refund ${inv.invoiceNumber}.`,
        });
        return;
      }
      setInvoices((prev) =>
        prev.map((row) => (row.paymentId === inv.paymentId ? { ...row, status: "REFUNDED" } : row)),
      );
      setFeedback({
        kind: "ok",
        text: `Refunded ${inv.invoiceNumber} (${formatMoney(inv.totalAmount, inv.currency)}).`,
      });
    } catch {
      setFeedback({ kind: "err", text: "Network error while processing refund." });
    } finally {
      setRefundingId(null);
    }
  }

  function handleExportCsv() {
    const header = [
      "Invoice Number",
      "Issued Date",
      "Status",
      "Gateway",
      "Gateway Payment ID",
      "Buyer Email",
      "Buyer Name",
      "Organization",
      "Buyer GSTIN",
      "Buyer State",
      "Description",
      "Currency",
      "Taxable Value",
      "CGST (9%)",
      "SGST (9%)",
      "IGST (18%)",
      "Discount",
      "Coupon",
      "Total Amount",
    ];

    const rows = filteredInvoices.map((inv) => [
      inv.invoiceNumber,
      new Date(inv.issuedAt).toISOString().slice(0, 10),
      inv.status,
      inv.gateway,
      inv.gatewayPaymentId ?? "",
      inv.buyer.email,
      inv.buyer.name,
      inv.buyer.orgName ?? "",
      inv.buyer.gstin ?? "",
      inv.buyer.state,
      inv.lineItems.map((l) => l.description).join("; "),
      inv.currency,
      inv.taxableValue,
      inv.cgstAmount,
      inv.sgstAmount,
      inv.igstAmount,
      inv.discountAmount,
      inv.couponCode ?? "",
      inv.totalAmount,
    ]);

    const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `krishna-gst-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-stone-900">
            Payments, GST Invoices &amp; Refunds
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Audit platform transactions, inspect CGST/SGST/IGST tax invoices, export accounting ledgers, and issue refunds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSellerEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Settings2 className="h-3.5 w-3.5" />
            {showSellerEditor ? "Hide Seller GST" : "Seller GST Header"}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export GST CSV ({filteredInvoices.length})
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
            feedback.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Collected Revenue (INR)</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {formatMoney(kpis.totalRevenueInr, "INR")}
          </p>
          <p className="mt-1 text-xs text-stone-500">{kpis.paidCount} paid tax invoices</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Collected GST (18%)</span>
            <Building2 className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {formatMoney(kpis.totalGstInr, "INR")}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            SAC {seller.sacCode} • GSTIN {seller.gstin}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Total Refunded</span>
            <RotateCcw className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {formatMoney(kpis.refundedInr, "INR")}
          </p>
          <p className="mt-1 text-xs text-stone-500">{kpis.refundedCount} refunded receipts</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Issued Invoices</span>
            <Receipt className="h-4 w-4 text-stone-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">{kpis.totalInvoices}</p>
          <p className="mt-1 text-xs text-stone-500">Seller State: {seller.state}</p>
        </div>
      </div>

      {/* Seller GST Header Form */}
      {showSellerEditor ? (
        <form
          onSubmit={handleSaveSeller}
          className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Seller Legal Entity &amp; GSTIN Configuration
              </h2>
              <p className="text-xs text-stone-500">
                Printed at the top of every PDF &amp; downloadable HTML Tax Invoice.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingSeller}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {savingSeller ? "Saving..." : "Save Seller GST Profile"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Legal Entity Name</span>
              <input
                type="text"
                required
                value={seller.legalName}
                onChange={(e) => setSeller({ ...seller, legalName: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Seller GSTIN</span>
              <input
                type="text"
                required
                value={seller.gstin}
                onChange={(e) => setSeller({ ...seller, gstin: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">PAN</span>
              <input
                type="text"
                required
                value={seller.pan}
                onChange={(e) => setSeller({ ...seller, pan: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">SAC / HSN Code</span>
              <input
                type="text"
                required
                value={seller.sacCode}
                onChange={(e) => setSeller({ ...seller, sacCode: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Origin State (Intra-state CGST+SGST)</span>
              <input
                type="text"
                required
                value={seller.state}
                onChange={(e) => setSeller({ ...seller, state: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Billing Email</span>
              <input
                type="email"
                required
                value={seller.email}
                onChange={(e) => setSeller({ ...seller, email: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="text-xs font-semibold text-stone-600">Registered Office Address</span>
              <input
                type="text"
                required
                value={seller.address}
                onChange={(e) => setSeller({ ...seller, address: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Website</span>
              <input
                type="text"
                value={seller.website}
                onChange={(e) => setSeller({ ...seller, website: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </form>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoice #, buyer email, org name, GSTIN or gateway ID..."
            className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-sm focus:border-stone-400 focus:outline-none"
          />
        </div>

        <select
          value={gatewayFilter}
          onChange={(e) => setGatewayFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
        >
          <option value="ALL">All Gateways</option>
          <option value="RAZORPAY">Razorpay</option>
          <option value="STRIPE">Stripe</option>
          <option value="PHONEPE">PhonePe</option>
          <option value="PAYPAL">PayPal</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUCCESS">Paid (SUCCESS)</option>
          <option value="REFUNDED">Refunded</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {/* Payments & Invoices Table */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">Invoice &amp; Date</th>
              <th className="px-4 py-3">Buyer / Organization</th>
              <th className="px-4 py-3">Gateway</th>
              <th className="px-4 py-3">GST &amp; Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filteredInvoices.map((inv) => {
              const gstTotal = inv.cgstAmount + inv.sgstAmount + inv.igstAmount;
              const statusTone =
                inv.status === "SUCCESS"
                  ? "bg-emerald-100 text-emerald-800"
                  : inv.status === "REFUNDED"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-amber-100 text-amber-800";

              return (
                <tr key={inv.paymentId} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono text-xs font-bold text-stone-900">
                      {inv.invoiceNumber}
                    </div>
                    <div className="text-xs text-stone-500 mt-0.5">
                      {new Date(inv.issuedAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                    <div className="text-xs text-stone-600 mt-1 max-w-[240px] truncate">
                      {inv.lineItems[0]?.description}
                    </div>
                    {inv.couponCode ? (
                      <span className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                        Coupon {inv.couponCode} (-{formatMoney(inv.discountAmount, inv.currency)})
                      </span>
                    ) : null}
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <div className="font-semibold text-stone-900">
                      {inv.buyer.orgName || inv.buyer.name}
                    </div>
                    <div className="text-xs text-stone-500">{inv.buyer.email}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500">
                      <span>{inv.buyer.state}</span>
                      {inv.buyer.gstin ? (
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-700">
                          GSTIN: {inv.buyer.gstin}
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 align-top text-xs">
                    <div className="font-semibold text-stone-800">{inv.gateway}</div>
                    <div className="font-mono text-[11px] text-stone-500 mt-0.5 max-w-[160px] truncate">
                      {inv.gatewayPaymentId || inv.gatewayOrderId || "—"}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 align-top text-xs">
                    <div className="text-sm font-bold text-stone-900">
                      {formatMoney(inv.totalAmount, inv.currency)}
                    </div>
                    {inv.gstRatePct > 0 ? (
                      <div className="text-[11px] text-stone-500 mt-0.5">
                        Base {formatMoney(inv.taxableValue, inv.currency)} + GST{" "}
                        {formatMoney(gstTotal, inv.currency)}{" "}
                        {inv.igstAmount > 0 ? "(IGST)" : "(CGST+SGST)"}
                      </div>
                    ) : (
                      <div className="text-[11px] text-stone-500 mt-0.5">Zero-rated export</div>
                    )}
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusTone}`}
                    >
                      {inv.status}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 align-top text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <Link
                        href={`/krishna/admin/payments/${inv.paymentId}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Invoice
                      </Link>
                      <a
                        href={`/api/invoices/${inv.paymentId}?format=html&download=1`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <Download className="h-3 w-3" />
                        HTML
                      </a>
                      {inv.status === "SUCCESS" && inv.gatewayPaymentId ? (
                        <button
                          type="button"
                          disabled={refundingId === inv.paymentId}
                          onClick={() => handleRefund(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {refundingId === inv.paymentId ? "Refunding..." : "Refund"}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}

            {filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-stone-500">
                  No payments or invoices match your current filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

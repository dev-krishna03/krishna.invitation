"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Receipt,
  Building2,
  Download,
  ExternalLink,
  CheckCircle2,
  Loader2,
  Save,
  IndianRupee,
  FileText,
} from "lucide-react";
import type { BuyerBillingProfile, TaxInvoiceVM } from "@/lib/invoice";

function formatMoney(amount: number, currency: string) {
  const sym = currency === "USD" ? "$" : "₹";
  return `${sym}${amount.toLocaleString("en-IN")}`;
}

export function BillingInvoicesHub({
  initialInvoices,
  initialBillingProfile,
  organizationName,
}: {
  initialInvoices: TaxInvoiceVM[];
  initialBillingProfile: BuyerBillingProfile;
  organizationName: string | null;
}) {
  const [profile, setProfile] = useState<BuyerBillingProfile>(initialBillingProfile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const paidInvoices = initialInvoices.filter((i) => i.status === "SUCCESS");
  const totalSpentInr = paidInvoices
    .filter((i) => i.currency === "INR")
    .reduce((acc, i) => acc + i.totalAmount, 0);
  const totalGstInr = paidInvoices
    .filter((i) => i.currency === "INR")
    .reduce((acc, i) => acc + i.cgstAmount + i.sgstAmount + i.igstAmount, 0);

  async function handleSaveBillingProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setErr(null);
    try {
      const res = await fetch("/api/workspace/billing-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const json = (await res.json()) as { error?: string; profile?: BuyerBillingProfile };
      if (!res.ok) throw new Error(json.error || "Failed to save billing profile");
      if (json.profile) setProfile(json.profile);
      setSavedNotice("Billing & GSTIN details saved — all new and existing invoices updated.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D9FC] bg-[#F5F1FE] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6520EE]">
            <Receipt className="h-3 w-3" />
            GST Tax Invoices &amp; Receipts
          </div>
          <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#12042F]">
            Billing &amp; Invoices
          </h1>
          <p className="mt-1 text-xs text-[#7A7387]">
            Download GST-compliant tax invoices, configure your Buyer GSTIN, and track plan &amp; invitation payments.
          </p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E5D9FC] bg-white p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Total Invoices
          </span>
          <p className="mt-1 text-2xl font-extrabold text-[#12042F]">{initialInvoices.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E5D9FC] bg-white p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Total Paid (INR)
          </span>
          <p className="mt-1 text-2xl font-extrabold text-[#6520EE]">
            ₹{totalSpentInr.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D9FC] bg-white p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Input GST Credit (18%)
          </span>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            ₹{totalGstInr.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D9FC] bg-white p-4 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Billing Studio / Org
          </span>
          <p className="mt-1 text-sm font-bold text-[#12042F] truncate">
            {organizationName || profile.billingName}
          </p>
        </div>
      </div>

      {/* Buyer Billing & GSTIN Details Form */}
      <form
        onSubmit={handleSaveBillingProfile}
        className="rounded-3xl border border-[#E5D9FC] bg-white p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#6520EE]" />
            <h2 className="font-serif text-base font-bold text-[#12042F]">
              Billing &amp; GSTIN Details (Appears on All Tax Invoices)
            </h2>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Legal Billing Name
            </label>
            <input
              required
              value={profile.billingName}
              onChange={(e) => setProfile({ ...profile, billingName: e.target.value })}
              placeholder="Studio or Host Full Name"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#6520EE] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Buyer GSTIN (Optional)
            </label>
            <input
              value={profile.gstin || ""}
              onChange={(e) => setProfile({ ...profile, gstin: e.target.value.toUpperCase() })}
              placeholder="e.g. 24AABCU9603R1ZM"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs font-mono uppercase text-stone-900 focus:border-[#6520EE] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Place of Supply (State)
            </label>
            <input
              value={profile.state || "Gujarat"}
              onChange={(e) => setProfile({ ...profile, state: e.target.value })}
              placeholder="e.g. Gujarat / Maharashtra"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs text-stone-900 focus:border-[#6520EE] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-end">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Billing Street Address
            </label>
            <input
              value={profile.address || ""}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              placeholder="Office / Studio address for GST invoice header"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs text-stone-900 focus:border-[#6520EE] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6520EE] hover:bg-[#5218c5] px-5 py-2.5 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Billing Profile</span>
          </button>
        </div>

        {err && <p className="text-xs font-semibold text-rose-600">{err}</p>}
      </form>

      {/* Invoices List */}
      <div className="overflow-hidden rounded-3xl border border-[#E5D9FC] bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-stone-100 bg-[#FAF9FD] px-6 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#6520EE]" />
            <h2 className="font-serif text-base font-bold text-[#12042F]">Issued Invoices</h2>
          </div>
          <span className="text-xs text-stone-500">{initialInvoices.length} records</span>
        </div>

        {initialInvoices.length === 0 ? (
          <div className="p-12 text-center text-xs text-stone-500">
            <IndianRupee className="h-8 w-8 mx-auto text-stone-300 mb-2" />
            No payments or invoices recorded yet. Once you activate an invitation, upgrade a plan, or unlock template slots, your GST tax invoices appear here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-stone-100 bg-stone-50/70 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-5 py-3 text-left">Invoice #</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Service / Description</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">GST (18%)</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {initialInvoices.map((inv) => {
                  const taxTotal = inv.cgstAmount + inv.sgstAmount + inv.igstAmount;
                  const statusColor =
                    inv.status === "SUCCESS"
                      ? "bg-emerald-100 text-emerald-800"
                      : inv.status === "REFUNDED"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800";

                  return (
                    <tr key={inv.id} className="hover:bg-[#FAF9FD]">
                      <td className="px-5 py-3.5 font-mono font-bold text-[#12042F]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3.5 text-stone-600">
                        {inv.issuedAt.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-stone-900">
                        {inv.lineItems[0]?.description}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-stone-600">
                        {formatMoney(inv.taxableValue, inv.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-stone-600">
                        {formatMoney(taxTotal, inv.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-[#12042F]">
                        {formatMoney(inv.totalAmount, inv.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusColor}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/dashboard/billing/${inv.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9FC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#6520EE] hover:bg-[#F5F1FE]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            View
                          </Link>
                          <a
                            href={`/api/invoices/${inv.id}?format=html&download=1`}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                            title="Download printable HTML tax invoice"
                          >
                            <Download className="h-3 w-3" />
                            Receipt
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

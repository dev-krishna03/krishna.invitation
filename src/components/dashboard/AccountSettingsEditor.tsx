"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Gift,
  Coins,
  Globe,
  Save,
  Loader2,
  CheckCircle2,
  Receipt,
  Building2,
} from "lucide-react";

export function AccountSettingsEditor({
  initialUser,
  orgName,
}: {
  initialUser: {
    email: string;
    name: string;
    locale: string;
    preferred_currency: string;
    referral_code: string;
    referral_credit: number;
  };
  orgName: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialUser.name);
  const [locale, setLocale] = useState(initialUser.locale || "en");
  const [currency, setCurrency] = useState(initialUser.preferred_currency || "INR");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrMsg(null);
    try {
      const res = await fetch("/api/workspace/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          locale,
          preferred_currency: currency,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update settings");
      setSavedMsg("Account preferences saved.");
      router.refresh();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
          Account &amp; Billing Settings
        </h1>
        <p className="mt-1 text-xs text-stone-500">
          Manage your profile details, preferred language, currency, and access GST tax invoices.
        </p>
      </div>

      {/* Quick Links Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href="/dashboard/billing"
          className="flex items-center justify-between rounded-2xl border border-[#E5D9FC] bg-[#F5F1FE]/60 p-4 hover:border-[#6520EE] transition-colors"
        >
          <div className="flex items-center gap-3">
            <Receipt className="h-5 w-5 text-[#6520EE]" />
            <div>
              <p className="text-xs font-bold text-[#12042F]">Billing &amp; Tax Invoices</p>
              <p className="text-[11px] text-stone-500">GSTIN &amp; printable PDF receipts</p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#6520EE]">Open →</span>
        </Link>

        <Link
          href="/dashboard/workspace"
          className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-4 hover:border-rose-400 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-rose-600" />
            <div>
              <p className="text-xs font-bold text-stone-900">Creator Org &amp; Avatar</p>
              <p className="text-[11px] text-stone-500 truncate max-w-[160px]">
                {orgName || "Set unique studio org name"}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-rose-600">Edit →</span>
        </Link>
      </div>

      <form onSubmit={save} className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-sm">
        <div className="border-b border-stone-100 bg-stone-50/50 p-4 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Profile Preferences
          </h3>
          {savedMsg && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {savedMsg}
            </span>
          )}
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 mb-1">
              <User className="h-3.5 w-3.5 text-stone-400" />
              Full Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 mb-1">
                <Globe className="h-3.5 w-3.5 text-blue-500" />
                Default Language
              </label>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-900"
              >
                <option value="en">English (en)</option>
                <option value="gu">ગુજરાતી (gu)</option>
                <option value="hi">हिंदी (hi)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 mb-1">
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                Preferred Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-900"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-stone-100 divide-y divide-stone-100 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="font-medium text-stone-500 flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-stone-400" />
                Email Address
              </span>
              <span className="font-semibold text-stone-900">{initialUser.email}</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="font-medium text-stone-500 flex items-center gap-2">
                <Gift className="h-3.5 w-3.5 text-rose-500" />
                Referral Code
              </span>
              <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                {initialUser.referral_code}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="font-medium text-stone-500 flex items-center gap-2">
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                Referral Credits
              </span>
              <span className="font-semibold text-amber-800">₹{initialUser.referral_credit}</span>
            </div>
          </div>

          {errMsg && <p className="text-xs font-semibold text-rose-600">{errMsg}</p>}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6520EE] hover:bg-[#5218c5] px-5 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Changes</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

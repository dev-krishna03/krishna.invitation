"use client";

import { useState } from "react";
import { Save, Loader2, CheckCircle2, Sparkles, Compass, Coins, Layers } from "lucide-react";

export function TemplateFeeControlCard({
  initialConfig,
}: {
  initialConfig: {
    freeStartingLimit: number;
    createFeeInr: number;
    exploreFeeInr: number;
    feeMode: "after_free_quota" | "always_charge" | "free";
  };
}) {
  const [freeLimit, setFreeLimit] = useState(initialConfig.freeStartingLimit);
  const [createFee, setCreateFee] = useState(initialConfig.createFeeInr);
  const [exploreFee, setExploreFee] = useState(initialConfig.exploreFeeInr);
  const [feeMode, setFeeMode] = useState(initialConfig.feeMode);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function saveAll() {
    setSaving(true);
    setSavedMsg(null);
    setErrMsg(null);

    try {
      const updates = [
        { key: "free_starting_templates_limit", value: Number(freeLimit) },
        { key: "template_create_fee_inr", value: Number(createFee) },
        { key: "template_explore_fee_inr", value: Number(exploreFee) },
        { key: "template_fee_mode", value: feeMode },
      ];

      for (const u of updates) {
        const res = await fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(u),
        });
        if (!res.ok) throw new Error(`Failed saving ${u.key}`);
      }

      setSavedMsg("Template create & explore pricing updated across the platform!");
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to save fees");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/60 via-white to-rose-50/40 p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-100 pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 text-white shadow-xs shrink-0">
            <Coins className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-serif text-lg font-bold text-stone-900">
              Template Create &amp; Explore Fee Controls
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Set how much creators pay to create new templates or explore/fork community templates after free slots (or per template).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={saveAll}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 hover:bg-stone-800 px-5 py-2.5 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-50 shrink-0"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{saving ? "Saving..." : "Save Fee Rules"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-violet-600" />
            <span>Free Starter Quota</span>
          </label>
          <input
            type="number"
            min={0}
            value={freeLimit}
            onChange={(e) => setFreeLimit(Number(e.target.value))}
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-bold text-stone-900"
          />
          <span className="text-[10px] text-stone-400 block">
            First N templates created for ₹0 before charging fees.
          </span>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-rose-600" />
            <span>Create Template Fee (₹)</span>
          </label>
          <input
            type="number"
            min={0}
            value={createFee}
            onChange={(e) => setCreateFee(Number(e.target.value))}
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-bold text-stone-900"
          />
          <span className="text-[10px] text-stone-400 block">
            Fee to create a blank/custom template.
          </span>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-amber-600" />
            <span>Explore / Fork Fee (₹)</span>
          </label>
          <input
            type="number"
            min={0}
            value={exploreFee}
            onChange={(e) => setExploreFee(Number(e.target.value))}
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-bold text-stone-900"
          />
          <span className="text-[10px] text-stone-400 block">
            Fee to explore &amp; import a community template.
          </span>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
            Charging Rule Mode
          </label>
          <select
            value={feeMode}
            onChange={(e) => setFeeMode(e.target.value as "after_free_quota" | "always_charge" | "free")}
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-900 cursor-pointer"
          >
            <option value="after_free_quota">Free first {freeLimit}, then pay fee</option>
            <option value="always_charge">Always charge per create / explore</option>
            <option value="free">Completely Free (₹0)</option>
          </select>
          <span className="text-[10px] text-stone-400 block">
            Controls when Razorpay checkout triggers in Studio / Wizard.
          </span>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-800">
          {errMsg}
        </div>
      )}
    </section>
  );
}

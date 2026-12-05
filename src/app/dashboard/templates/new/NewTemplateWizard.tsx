"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  FilePlus2,
  ShoppingBag,
  Save as SaveIcon,
  ArrowRight,
  Sparkles,
  Loader2,
  CreditCard,
  ShieldCheck,
  Coins,
  X,
} from "lucide-react";

type Source = "blank" | "fromInvitation" | "importCommunity";

type InvitationLite = { id: string; title: string; event_type: string; created_at: string };
type CommunityLite = { id: string; name: string; price: number | null; currency: string; category: string; creator: string };

type FeeConfig = {
  freeStartingLimit: number;
  createFeeInr: number;
  exploreFeeInr: number;
  feeMode: "after_free_quota" | "always_charge" | "free";
};

const CATEGORIES = ["LUXURY", "MINIMAL", "TRADITIONAL", "MODERN", "FLORAL", "RUSTIC"] as const;

export function NewTemplateWizard({
  initialSource,
  invitations,
  community,
  feeConfig = { freeStartingLimit: 5, createFeeInr: 99, exploreFeeInr: 149, feeMode: "after_free_quota" },
  currentTemplateCount = 0,
  planMonthlyPrice = 0,
  planMaxFree = 5,
}: {
  initialSource: Source;
  invitations: InvitationLite[];
  community: CommunityLite[];
  feeConfig?: FeeConfig;
  currentTemplateCount?: number;
  planMonthlyPrice?: number;
  planMaxFree?: number | null;
}) {
  const router = useRouter();
  const [source, setSource] = useState<Source>(initialSource);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("MINIMAL");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [invitationId, setInvitationId] = useState<string | null>(null);
  const [communityTemplateId, setCommunityTemplateId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payModal, setPayModal] = useState<{ open: boolean; amount: number; reason: string } | null>(null);

  const feeSummary = useMemo(() => {
    if (feeConfig.feeMode === "free") {
      return { amount: 0, reason: "Free creator access enabled by platform." };
    }
    const effectiveLimit = planMaxFree ?? feeConfig.freeStartingLimit;
    const withinFree = planMonthlyPrice > 0 || currentTemplateCount < effectiveLimit;

    if (source === "importCommunity") {
      if (feeConfig.feeMode === "always_charge" || !withinFree) {
        return {
          amount: feeConfig.exploreFeeInr,
          reason:
            feeConfig.feeMode === "always_charge"
              ? `Explore & Import Community Template Fee: ₹${feeConfig.exploreFeeInr}`
              : `Free limit (${currentTemplateCount}/${effectiveLimit}) reached · Explore Fee: ₹${feeConfig.exploreFeeInr}`,
        };
      }
      return {
        amount: 0,
        reason: `Free starter quota (${currentTemplateCount}/${effectiveLimit} templates used)`,
      };
    }

    if (feeConfig.feeMode === "always_charge") {
      return {
        amount: feeConfig.createFeeInr,
        reason: `Template Creation Fee: ₹${feeConfig.createFeeInr} (configured by Super Admin)`,
      };
    }
    if (!withinFree) {
      return {
        amount: feeConfig.createFeeInr,
        reason: `Free quota (${effectiveLimit}) used · Pay ₹${feeConfig.createFeeInr} to unlock new template`,
      };
    }
    return {
      amount: 0,
      reason: `Free starter slot (${currentTemplateCount + 1} of ${effectiveLimit})`,
    };
  }, [source, feeConfig, currentTemplateCount, planMonthlyPrice, planMaxFree]);

  const disabled = useMemo(() => {
    if (!name) return true;
    if (source === "fromInvitation" && !invitationId) return true;
    if (source === "importCommunity" && !communityTemplateId) return true;
    return false;
  }, [name, source, invitationId, communityTemplateId]);

  async function submit(paymentConfirmed = false, paymentReference?: string) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/workspace/templates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source,
        name,
        description: description || undefined,
        category,
        thumbnail_url: thumbnailUrl || undefined,
        preview_url: thumbnailUrl || undefined,
        invitationId: source === "fromInvitation" ? invitationId : undefined,
        communityTemplateId: source === "importCommunity" ? communityTemplateId : undefined,
        paymentConfirmed,
        paymentReference,
      }),
    });
    setBusy(false);

    if (res.status === 402) {
      const d = (await res.json().catch(() => ({}))) as { amountInr?: number; error?: string };
      setPayModal({
        open: true,
        amount: d.amountInr ?? feeSummary.amount,
        reason: d.error || feeSummary.reason,
      });
      return;
    }

    if (!res.ok) {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setError(d.error ?? "Failed");
      return;
    }

    setPayModal(null);
    const d = (await res.json()) as { template: { id: string } };
    router.push(`/dashboard/templates/${d.template.id}/edit`);
  }

  return (
    <div className="space-y-5">
      {/* Creator Fee & Quota Banner */}
      <div className="rounded-2xl border border-[#E5D9FC] bg-gradient-to-r from-[#F5F1FE] via-white to-amber-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6520EE] text-white shrink-0">
            <Coins className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-bold text-[#12042F]">
              {feeSummary.amount > 0
                ? `Unlock Fee Required: ₹${feeSummary.amount}`
                : "Included in Your Creator Allowance (₹0)"}
            </p>
            <p className="text-[11px] text-stone-600">{feeSummary.reason}</p>
          </div>
        </div>
        <span className="rounded-full border border-stone-200 bg-white px-3 py-1 text-[10px] font-bold text-stone-700 self-start sm:self-center">
          Admin Rates · Create: ₹{feeConfig.createFeeInr} · Explore: ₹{feeConfig.exploreFeeInr}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Source picker */}
        <div className="space-y-2">
          <SourceOption
            active={source === "blank"}
            icon={FilePlus2}
            title="Start blank"
            caption="Design from scratch in Canva Studio."
            tone="rose"
            onClick={() => setSource("blank")}
          />
          <SourceOption
            active={source === "importCommunity"}
            icon={ShoppingBag}
            title="Explore & import from community"
            caption={
              feeConfig.feeMode === "always_charge" && feeConfig.exploreFeeInr > 0
                ? `Unlock marketplace template (₹${feeConfig.exploreFeeInr})`
                : "Fork a marketplace template."
            }
            tone="amber"
            onClick={() => setSource("importCommunity")}
          />
          <SourceOption
            active={source === "fromInvitation"}
            icon={SaveIcon}
            title="Save invitation as template"
            caption="Promote one of your invitations."
            tone="sky"
            onClick={() => setSource("fromInvitation")}
          />
        </div>

        {/* Form */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-lg font-bold text-stone-900">
            {source === "blank"
              ? "Blank template"
              : source === "importCommunity"
                ? "Explore & Import Community Template"
                : "From invitation"}
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Give it a name — then design visually in the Canva Studio or upload a cover image.
          </p>

          <div className="mt-5 space-y-3">
            <Field label="Template name">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sunset Royal"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Description (optional)">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short pitch for buyers"
                className="h-20 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </Field>

            <Field label="Template View Image URL (Optional)">
              <input
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="https://.../cover.png (or upload in editor next)"
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono"
              />
            </Field>

            {source === "blank" && (
              <Field label="Category">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            )}

            {source === "fromInvitation" && (
              <Field label="Pick an invitation">
                {invitations.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-stone-300 p-3 text-xs text-stone-500">
                    No invitations yet. Create one first.
                  </p>
                ) : (
                  <select
                    value={invitationId ?? ""}
                    onChange={(e) => setInvitationId(e.target.value || null)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select…</option>
                    {invitations.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.title} — {i.event_type}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            )}

            {source === "importCommunity" && (
              <Field label="Pick a community template to explore & fork">
                {community.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-stone-300 p-3 text-xs text-stone-500">
                    Nothing in the marketplace yet.
                  </p>
                ) : (
                  <div className="grid max-h-80 gap-2 overflow-y-auto rounded-lg border border-stone-200 p-2">
                    {community.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => setCommunityTemplateId(c.id)}
                        className={`flex items-center justify-between rounded-lg border p-2 text-left cursor-pointer ${
                          communityTemplateId === c.id ? "border-stone-900 bg-stone-50" : "border-stone-200 bg-white hover:bg-stone-50"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-stone-900">{c.name}</p>
                          <p className="text-[11px] text-stone-500">
                            {c.category.toLowerCase()} · by {c.creator}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-stone-900">
                          {c.price ? `${c.currency === "INR" ? "₹" : c.currency}${c.price.toLocaleString()}` : "Free"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-1 text-[11px] text-stone-500">
                  Importing copies the template into your workspace. The original creator keeps ownership of their listing.
                </p>
              </Field>
            )}

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <motion.button
              type="button"
              onClick={() => {
                if (feeSummary.amount > 0) {
                  setPayModal({ open: true, amount: feeSummary.amount, reason: feeSummary.reason });
                } else {
                  submit(false);
                }
              }}
              disabled={disabled || busy}
              whileHover={!disabled ? { scale: 1.01 } : undefined}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 px-5 py-3 text-xs font-bold text-white shadow-md shadow-rose-900/15 disabled:opacity-50 cursor-pointer"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : feeSummary.amount > 0 ? <CreditCard className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {busy
                ? "Processing…"
                : feeSummary.amount > 0
                  ? `Pay ₹${feeSummary.amount} & ${source === "importCommunity" ? "Explore Template" : "Create Template"}`
                  : "Create template"}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </motion.button>
          </div>
        </div>
      </div>

      {/* Razorpay / Unlock Fee Checkout Modal */}
      <AnimatePresence>
        {payModal?.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-[#6520EE]" />
                  <h3 className="font-serif text-lg font-bold text-stone-900">
                    {source === "importCommunity" ? "Unlock Community Template" : "Unlock Template Creation"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-2xl border border-[#E5D9FC] bg-[#F5F1FE]/70 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-700">
                  <span>{source === "importCommunity" ? "Community Explore & Fork Fee" : "Template Creation Fee"}</span>
                  <span className="font-serif text-xl font-bold text-[#6520EE]">₹{payModal.amount.toLocaleString()}</span>
                </div>
                <p className="text-[11px] text-stone-600">{payModal.reason}</p>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Secured by Razorpay Central Checkout. Unlocks template &amp; Canva Studio access immediately.</span>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="flex-1 rounded-xl border border-stone-200 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submit(true, `pay_rzp_${Date.now()}`)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6520EE] hover:bg-[#5213D2] py-2.5 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />}
                  <span>Pay ₹{payModal.amount} &amp; Continue</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SourceOption({
  active, icon: Icon, title, caption, tone, onClick,
}: {
  active: boolean;
  icon: React.ElementType;
  title: string;
  caption: string;
  tone: "rose" | "amber" | "sky";
  onClick: () => void;
}) {
  const toneMap = {
    rose: "border-rose-200",
    amber: "border-amber-200",
    sky: "border-sky-200",
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-xl border p-3 text-left transition-all cursor-pointer ${toneMap} ${
        active ? "bg-stone-900 text-white" : "bg-white hover:bg-stone-50"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${active ? "bg-white/15" : "bg-stone-100"}`}>
          <Icon className={`h-4 w-4 ${active ? "text-white" : "text-stone-700"}`} />
        </span>
        <div>
          <p className={`text-sm font-bold ${active ? "text-white" : "text-stone-900"}`}>{title}</p>
          <p className={`text-[11px] ${active ? "text-white/75" : "text-stone-500"}`}>{caption}</p>
        </div>
      </div>
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-bold text-stone-700">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

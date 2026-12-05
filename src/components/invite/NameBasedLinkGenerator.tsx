"use client";

import { useState, useMemo } from "react";
import { UserCheck, Copy, Check, Send, Plus, ExternalLink, Sparkles } from "lucide-react";
import { slugifyGuestName } from "@/lib/guest-slug";

export interface SavedGuestRecord {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  email: string | null;
  group_name: string | null;
  plus_allowed: number;
  rsvp_status: "PENDING" | "ACCEPTED" | "DECLINED" | "MAYBE";
  rsvp_at: string | null;
  rsvp_message: string | null;
  dietary_notes: string | null;
  viewed_at: string | null;
}

export function NameBasedLinkGenerator({
  invitationId,
  invitationSlug,
  invitationTitle,
  baseUrl,
  onGuestSaved,
}: {
  invitationId: string;
  invitationSlug: string;
  invitationTitle: string;
  baseUrl?: string;
  onGuestSaved?: (guest: SavedGuestRecord) => void;
}) {
  const [recipientName, setRecipientName] = useState("Sharma Family");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const origin =
    baseUrl || (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");

  const nameSlug = useMemo(
    () => slugifyGuestName(recipientName || "guest"),
    [recipientName],
  );

  const personalUrl = `${origin}/invite/${invitationSlug}/${nameSlug}`;

  function handleCopy() {
    if (!recipientName.trim()) return;
    navigator.clipboard.writeText(personalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSaveToGuestList() {
    if (!recipientName.trim()) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      const res = await fetch(`/api/invitations/${invitationId}/guests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guests: [
            {
              name: recipientName.trim(),
              phone: recipientPhone.trim() || undefined,
              plus_allowed: 1,
            },
          ],
        }),
      });
      const data = await res.json();
      if (res.ok && data.guests?.[0]) {
        const raw = data.guests[0];
        const g: SavedGuestRecord = {
          id: String(raw.id),
          name: String(raw.name),
          slug: String(raw.slug),
          phone: raw.phone ?? null,
          email: raw.email ?? null,
          group_name: raw.group_name ?? null,
          plus_allowed: Number(raw.plus_allowed ?? 1),
          rsvp_status: raw.rsvp_status ?? "PENDING",
          rsvp_at: raw.rsvp_at ?? null,
          rsvp_message: raw.rsvp_message ?? null,
          dietary_notes: raw.dietary_notes ?? null,
          viewed_at: raw.viewed_at ?? null,
        };
        const finalUrl = `${origin}/invite/${invitationSlug}/${g.slug}`;
        navigator.clipboard.writeText(finalUrl);
        setSavedNotice(`Saved "${g.name}" with personal link /${g.slug} & copied!`);
        if (onGuestSaved) onGuestSaved(g);
      } else {
        handleCopy();
        setSavedNotice("Personal name link copied!");
      }
    } catch {
      handleCopy();
      setSavedNotice("Personal name link copied!");
    } finally {
      setSaving(false);
    }
  }

  const whatsappText = `Namaste ${recipientName.trim() || "Ji"}! 🌸\n\nYou are cordially invited to ${invitationTitle}.\n\nView your personal invitation card & RSVP here:\n${personalUrl}`;
  const cleanPhone = recipientPhone.replace(/\D/g, "");
  const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const waHref = formattedPhone
    ? `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(whatsappText)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div className="rounded-3xl border border-[#E5D9FC] bg-gradient-to-br from-[#F5F1FE]/70 via-white to-amber-50/30 p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#6520EE]/10 border border-[#E5D9FC] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6520EE]">
            <Sparkles className="h-3 w-3" />
            Name-Based Individual Link
          </span>
          <h3 className="mt-1.5 font-serif text-base font-bold text-[#12042F]">
            Send Invitation With Guest Name (Instant Personal URL)
          </h3>
          <p className="text-xs text-stone-500">
            Enter any recipient&apos;s name to generate their own unique link (e.g. <code className="font-mono text-[#6520EE]">/{nameSlug}</code>). The card greets them by name automatically.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1">
            Recipient / Family Name *
          </label>
          <div className="relative">
            <UserCheck className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#6520EE]" />
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Sharma Family or Dr. Vikram Kapoor"
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs font-semibold text-stone-900 focus:border-[#6520EE] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1">
            WhatsApp Number (Optional)
          </label>
          <input
            type="tel"
            value={recipientPhone}
            onChange={(e) => setRecipientPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-mono text-stone-900 focus:border-[#6520EE] focus:outline-none"
          />
        </div>
      </div>

      {/* Live Preview URL Bar & Quick Actions */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 rounded-2xl border border-[#E5D9FC] bg-white p-2.5">
        <div className="flex-1 flex items-center gap-2 px-2 overflow-hidden">
          <span className="text-[10px] font-bold uppercase text-stone-400 shrink-0">Personal Link:</span>
          <span className="text-xs font-mono text-[#6520EE] truncate select-all">
            {personalUrl}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 px-3 py-2 text-[11px] font-bold text-white cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied!" : "Copy Link"}</span>
          </button>

          <button
            type="button"
            disabled={saving || !recipientName.trim()}
            onClick={handleSaveToGuestList}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D9FC] bg-[#F5F1FE] hover:bg-[#EBE2FD] px-3 py-2 text-[11px] font-bold text-[#6520EE] cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Save & Track"}</span>
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-[11px] font-bold text-white"
          >
            <Send className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>

          <a
            href={`/invite/${invitationSlug}/${nameSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-50"
            title="Preview personalized link"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {savedNotice && (
        <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
          <Check className="h-3.5 w-3.5" />
          <span>{savedNotice}</span>
        </p>
      )}
    </div>
  );
}

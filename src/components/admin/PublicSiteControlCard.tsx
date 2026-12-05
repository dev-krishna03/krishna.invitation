"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Info,
  Languages,
  Loader2,
  Mail,
  Megaphone,
  Save,
  Sparkles,
} from "lucide-react";
import type { PublicSiteConfig } from "@/lib/public-site";
import { ALL_SUPPORTED_LOCALES, LOCALE_META, type SupportedLocale } from "@/lib/i18n";

type TabId = "brand" | "hero" | "about" | "contact";

export function PublicSiteControlCard({ initialConfig }: { initialConfig: PublicSiteConfig }) {
  const [cfg, setCfg] = useState<PublicSiteConfig>(initialConfig);
  const [tab, setTab] = useState<TabId>("brand");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "public_site_config",
          value: cfg,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ kind: "err", text: data.error ?? "Failed to update public website settings" });
        return;
      }
      setFeedback({
        kind: "ok",
        text: "Public website branding, banners, about story, and support contact details saved.",
      });
    } catch {
      setFeedback({ kind: "err", text: "Network error saving website configuration" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700">
            <Globe className="h-3.5 w-3.5" />
            Public Website &amp; Content Controls
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold text-stone-900">
            Manage Header Brand, Announcements, Hero, About &amp; Contact Pages
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Changes update public pages (<code className="rounded bg-stone-100 px-1">/</code>,{" "}
            <code className="rounded bg-stone-100 px-1">/about</code>,{" "}
            <code className="rounded bg-stone-100 px-1">/contact</code>, Navbar &amp; Footer) immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Home
          </Link>
          <Link
            href="/about"
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            About
          </Link>
          <Link
            href="/contact"
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            Contact
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? "Saving..." : "Save Public Site"}
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-100 pb-3">
        {[
          { id: "brand" as const, label: "Brand, Banner & Status", icon: Megaphone },
          { id: "hero" as const, label: "Landing Hero & SEO", icon: Sparkles },
          { id: "about" as const, label: "About Story & Stats", icon: Info },
          { id: "contact" as const, label: "Support & Footer Links", icon: Mail },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-stone-900 text-white"
                  : "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "brand" ? (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Brand Wordmark Prefix</span>
              <input
                type="text"
                required
                value={cfg.brandName}
                onChange={(e) => setCfg({ ...cfg, brandName: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Brand Wordmark Suffix</span>
              <input
                type="text"
                value={cfg.brandDotPart}
                onChange={(e) => setCfg({ ...cfg, brandDotPart: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Footer Copyright Line</span>
              <input
                type="text"
                value={cfg.copyrightText}
                onChange={(e) => setCfg({ ...cfg, copyrightText: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-600">Footer Tagline</span>
            <textarea
              rows={2}
              value={cfg.tagline}
              onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <label className="flex items-center gap-2 text-xs font-bold text-stone-800">
              <input
                type="checkbox"
                checked={cfg.announcementEnabled}
                onChange={(e) => setCfg({ ...cfg, announcementEnabled: e.target.checked })}
              />
              Show Top Public Announcement Bar across public pages
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1 md:col-span-2">
                <span className="text-xs font-semibold text-stone-600">Announcement Message</span>
                <input
                  type="text"
                  value={cfg.announcementText}
                  onChange={(e) => setCfg({ ...cfg, announcementText: e.target.value })}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-stone-600">CTA Label</span>
                  <input
                    type="text"
                    value={cfg.announcementCta}
                    onChange={(e) => setCfg({ ...cfg, announcementCta: e.target.value })}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-stone-600">CTA Link</span>
                  <input
                    type="text"
                    value={cfg.announcementHref}
                    onChange={(e) => setCfg({ ...cfg, announcementHref: e.target.value })}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
            <label className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <input
                type="checkbox"
                checked={cfg.maintenanceEnabled}
                onChange={(e) => setCfg({ ...cfg, maintenanceEnabled: e.target.checked })}
              />
              Show Public Site Service / Maintenance Notice Banner
            </label>
            <input
              type="text"
              value={cfg.maintenanceMessage}
              onChange={(e) => setCfg({ ...cfg, maintenanceMessage: e.target.value })}
              className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
              <Languages className="h-3.5 w-3.5 text-rose-700" />
              <span>Multi-Language Platform Configuration</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-stone-600">Default Public Language</span>
                <select
                  value={cfg.defaultLocale}
                  onChange={(e) => setCfg({ ...cfg, defaultLocale: e.target.value as SupportedLocale })}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  {ALL_SUPPORTED_LOCALES.map((code) => (
                    <option key={code} value={code}>
                      {LOCALE_META[code].nativeLabel} ({LOCALE_META[code].label})
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-stone-600">Enabled Switcher Languages</span>
                <div className="flex flex-wrap gap-3 pt-1.5">
                  {ALL_SUPPORTED_LOCALES.map((code) => {
                    const checked = cfg.enabledLocales.includes(code);
                    return (
                      <label key={code} className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? Array.from(new Set([...cfg.enabledLocales, code]))
                              : cfg.enabledLocales.filter((x) => x !== code);
                            if (next.length === 0) return;
                            const nextDefault = next.includes(cfg.defaultLocale) ? cfg.defaultLocale : next[0];
                            setCfg({ ...cfg, enabledLocales: next, defaultLocale: nextDefault });
                          }}
                        />
                        <span>{LOCALE_META[code].nativeLabel}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "hero" ? (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Hero Top Pill Badge</span>
              <input
                type="text"
                value={cfg.heroBadge}
                onChange={(e) => setCfg({ ...cfg, heroBadge: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Hero Headline Prefix</span>
              <input
                type="text"
                value={cfg.heroHeadline}
                onChange={(e) => setCfg({ ...cfg, heroHeadline: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Hero Highlighted Word</span>
              <input
                type="text"
                value={cfg.heroHighlight}
                onChange={(e) => setCfg({ ...cfg, heroHighlight: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-600">Hero Subheadline</span>
            <textarea
              rows={3}
              value={cfg.heroSubheadline}
              onChange={(e) => setCfg({ ...cfg, heroSubheadline: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Default SEO Meta Title</span>
              <input
                type="text"
                value={cfg.defaultMetaTitle}
                onChange={(e) => setCfg({ ...cfg, defaultMetaTitle: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Default SEO Meta Description</span>
              <input
                type="text"
                value={cfg.defaultMetaDescription}
                onChange={(e) => setCfg({ ...cfg, defaultMetaDescription: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>
      ) : null}

      {tab === "about" ? (
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Vision Badge</span>
              <input
                type="text"
                value={cfg.aboutBadge}
                onChange={(e) => setCfg({ ...cfg, aboutBadge: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">About Headline</span>
              <input
                type="text"
                value={cfg.aboutTitle}
                onChange={(e) => setCfg({ ...cfg, aboutTitle: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-600">About Intro Subtitle</span>
            <textarea
              rows={2}
              value={cfg.aboutSubtitle}
              onChange={(e) => setCfg({ ...cfg, aboutSubtitle: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Our Story Paragraph 1</span>
              <textarea
                rows={4}
                value={cfg.aboutStory}
                onChange={(e) => setCfg({ ...cfg, aboutStory: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Our Mission Paragraph 2</span>
              <textarea
                rows={4}
                value={cfg.aboutMission}
                onChange={(e) => setCfg({ ...cfg, aboutMission: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Invites Sent Stat</span>
              <input
                type="text"
                value={cfg.statInvitesSent}
                onChange={(e) => setCfg({ ...cfg, statInvitesSent: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">RSVPs Tracked Stat</span>
              <input
                type="text"
                value={cfg.statRsvpsTracked}
                onChange={(e) => setCfg({ ...cfg, statRsvpsTracked: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Paper Saved Stat</span>
              <input
                type="text"
                value={cfg.statPaperSaved}
                onChange={(e) => setCfg({ ...cfg, statPaperSaved: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Languages Stat</span>
              <input
                type="text"
                value={cfg.statLanguages}
                onChange={(e) => setCfg({ ...cfg, statLanguages: e.target.value })}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>
      ) : null}

      {tab === "contact" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">Support Email (also used for /contact form delivery)</span>
            <input
              type="email"
              required
              value={cfg.supportEmail}
              onChange={(e) => setCfg({ ...cfg, supportEmail: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">WhatsApp Concierge Phone</span>
            <input
              type="text"
              value={cfg.whatsappNumber}
              onChange={(e) => setCfg({ ...cfg, whatsappNumber: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">Support Hours</span>
            <input
              type="text"
              value={cfg.supportHours}
              onChange={(e) => setCfg({ ...cfg, supportHours: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">Response SLA Message</span>
            <input
              type="text"
              value={cfg.responseTimeText}
              onChange={(e) => setCfg({ ...cfg, responseTimeText: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="text-xs font-semibold text-stone-600">Studio / Office Address</span>
            <input
              type="text"
              value={cfg.officeAddress}
              onChange={(e) => setCfg({ ...cfg, officeAddress: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">Instagram URL</span>
            <input
              type="url"
              value={cfg.instagramUrl}
              onChange={(e) => setCfg({ ...cfg, instagramUrl: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">YouTube URL</span>
            <input
              type="url"
              value={cfg.youtubeUrl}
              onChange={(e) => setCfg({ ...cfg, youtubeUrl: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
        </div>
      ) : null}
    </form>
  );
}

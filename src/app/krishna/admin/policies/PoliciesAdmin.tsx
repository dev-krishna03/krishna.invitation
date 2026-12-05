"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FilePlus2,
  Loader2,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { MarkdownContent } from "@/components/public/MarkdownContent";

export type PolicyVM = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  content: string;
  version: string;
  is_published: boolean;
  effective_at: string;
};

const POLICY_PRESETS: Array<{ title: string; slug: string; summary: string; content: string }> = [
  {
    title: "Cookie & Tracking Policy",
    slug: "cookie-policy",
    summary: "How session cookies and essential tokens keep your invitations secure.",
    content:
      "# Cookie & Tracking Policy\n\nWe use strictly necessary authentication and session cookies to protect host dashboards and RSVP links.\n\n## Categories of Cookies\n- **Essential Session Cookies**: Required for sign-in, admin verification, and active cart state.\n- **Preference Storage**: Remembers your chosen language (English, Gujarati, Hindi).\n\nFor questions, contact our privacy desk from the Contact page.",
  },
  {
    title: "Acceptable Use & Anti-Spam Policy",
    slug: "acceptable-use",
    summary: "Guidelines for sending WhatsApp invites, guest links, and uploaded media.",
    content:
      "# Acceptable Use Policy\n\nHosts and agencies must only invite personal wedding, family, or event guests who expect communication.\n\n- **Zero Unsolicited Blast Spam**: Automated promotional solicitation is prohibited.\n- **Respectful Media**: Uploaded photos and audio must belong to the celebration host or be licensed.",
  },
  {
    title: "DMCA & Copyright Takedown Policy",
    slug: "copyright-policy",
    summary: "How designers and rights holders report unauthorized template reuse.",
    content:
      "# Copyright & Takedown Policy\n\nKrishna Invitations respects intellectual property rights for templates, custom calligraphy, music, and photography.\n\n## Reporting an Issue\n- Email the original asset URL and offending template link.\n- Verified claims are reviewed within 24 business hours.",
  },
];

function bumpVersion(current: string, major = false): string {
  const parts = current.split(".").map((n) => parseInt(n, 10));
  const maj = Number.isFinite(parts[0]) ? parts[0] : 1;
  const min = Number.isFinite(parts[1]) ? parts[1] : 0;
  return major ? `${maj + 1}.0` : `${maj}.${min + 1}`;
}

export function PoliciesAdmin({ initialPolicies }: { initialPolicies: PolicyVM[] }) {
  const [policies, setPolicies] = useState<PolicyVM[]>(initialPolicies);
  const [selectedId, setSelectedId] = useState(initialPolicies[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newVersion, setNewVersion] = useState("1.0");
  const [newPublished, setNewPublished] = useState(true);
  const [newEffectiveAt, setNewEffectiveAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [newContent, setNewContent] = useState("# New Policy\n\nDescribe the terms clearly.");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return policies;
    return policies.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.summary ?? "").toLowerCase().includes(q),
    );
  }, [policies, query]);

  const selectedPolicy = policies.find((p) => p.id === selectedId) ?? filtered[0] ?? null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/admin/policies", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          slug: newSlug || undefined,
          summary: newSummary || null,
          version: newVersion,
          is_published: newPublished,
          effective_at: newEffectiveAt,
          content: newContent,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { policy?: PolicyVM & { effective_at: string }; error?: string };
      if (!res.ok || !data.policy) {
        setCreateError(data.error ?? "Failed to create policy");
        return;
      }
      const vm: PolicyVM = {
        id: data.policy.id,
        slug: data.policy.slug,
        title: data.policy.title,
        summary: data.policy.summary,
        content: data.policy.content,
        version: data.policy.version,
        is_published: data.policy.is_published,
        effective_at: String(data.policy.effective_at).slice(0, 10),
      };
      setPolicies((prev) => [...prev, vm].sort((a, b) => a.title.localeCompare(b.title)));
      setSelectedId(vm.id);
      setShowCreate(false);
      setNewTitle("");
      setNewSlug("");
      setNewSummary("");
    } catch {
      setCreateError("Network error creating policy");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter policies by title or slug..."
            className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-sm focus:border-stone-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/policies"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View /policies ({policies.filter((p) => p.is_published).length} live)
          </Link>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            {showCreate ? <X className="h-3.5 w-3.5" /> : <FilePlus2 className="h-3.5 w-3.5" />}
            {showCreate ? "Close Form" : "New Public Policy"}
          </button>
        </div>
      </div>

      {/* Create New Policy Form */}
      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-rose-200 bg-rose-50/30 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Create New Public Policy
              </h2>
              <p className="text-xs text-stone-500">
                Pick a legal starter preset or write your own custom Markdown document.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {POLICY_PRESETS.map((preset) => (
                <button
                  key={preset.slug}
                  type="button"
                  onClick={() => {
                    setNewTitle(preset.title);
                    setNewSlug(preset.slug);
                    setNewSummary(preset.summary);
                    setNewContent(preset.content);
                  }}
                  className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                >
                  + {preset.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
            <label className="space-y-1 md:col-span-2">
              <span className="text-xs font-semibold text-stone-600">Title</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Cookie Policy"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">URL Slug (optional)</span>
              <input
                type="text"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="cookie-policy"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Version</span>
              <input
                type="text"
                required
                value={newVersion}
                onChange={(e) => setNewVersion(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="text-xs font-semibold text-stone-600">Summary</span>
              <input
                type="text"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="One-line plain-English summary shown on /policies"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-stone-600">Effective Date</span>
              <input
                type="date"
                value={newEffectiveAt}
                onChange={(e) => setNewEffectiveAt(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-stone-700">
              <input
                type="checkbox"
                checked={newPublished}
                onChange={(e) => setNewPublished(e.target.checked)}
              />
              Publish immediately on /policies
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-600">Content (Markdown)</span>
            <textarea
              required
              rows={7}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 font-mono text-sm"
            />
          </label>

          {createError ? <p className="text-xs font-semibold text-rose-600">{createError}</p> : null}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Create Policy
            </button>
          </div>
        </form>
      ) : null}

      {/* Main Split View */}
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <ul className="space-y-1.5 rounded-2xl border border-stone-200 bg-white p-2.5 self-start">
          {filtered.map((p) => {
            const active = selectedPolicy?.id === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                    active ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{p.title}</span>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                        p.is_published
                          ? active
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "bg-emerald-50 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {p.is_published ? "Live" : "Hidden"}
                    </span>
                  </div>
                  <div className={`mt-1 flex items-center gap-2 font-mono text-[10px] ${active ? "text-stone-300" : "text-stone-400"}`}>
                    <span>/{p.slug}</span>
                    <span>•</span>
                    <span>v{p.version}</span>
                  </div>
                </button>
              </li>
            );
          })}
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-stone-400">
              No matching policies.
            </li>
          ) : null}
        </ul>

        {selectedPolicy ? (
          <PolicyEditor
            key={selectedPolicy.id}
            initial={selectedPolicy}
            onUpdated={(updated) => {
              setPolicies((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
            }}
            onDeleted={(deletedId) => {
              setPolicies((prev) => {
                const next = prev.filter((row) => row.id !== deletedId);
                setSelectedId(next[0]?.id ?? "");
                return next;
              });
            }}
          />
        ) : (
          <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">
            Select or create a policy document to manage its legal copy and publication status.
          </div>
        )}
      </div>
    </div>
  );
}

function PolicyEditor({
  initial,
  onUpdated,
  onDeleted,
}: {
  initial: PolicyVM;
  onUpdated: (p: PolicyVM) => void;
  onDeleted: (id: string) => void;
}) {
  const [p, setP] = useState<PolicyVM>(initial);
  const [viewMode, setViewMode] = useState<"edit" | "split" | "preview">("edit");
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch(`/api/admin/policies/${p.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: p.slug,
          title: p.title,
          summary: p.summary,
          content: p.content,
          version: p.version,
          is_published: p.is_published,
          effective_at: p.effective_at,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { policy?: PolicyVM & { effective_at: string }; error?: string };
      if (!res.ok || !d.policy) {
        setError(d.error ?? "Failed to update policy");
        return;
      }
      const next: PolicyVM = {
        id: d.policy.id,
        slug: d.policy.slug,
        title: d.policy.title,
        summary: d.policy.summary,
        content: d.policy.content,
        version: d.policy.version,
        is_published: d.policy.is_published,
        effective_at: String(d.policy.effective_at).slice(0, 10),
      };
      setP(next);
      onUpdated(next);
      setSaved(new Date().toLocaleTimeString());
    } catch {
      setError("Network error saving policy");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/policies/${p.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setError(d.error ?? "Failed to delete policy");
        setDeleting(false);
        return;
      }
      onDeleted(p.id);
    } catch {
      setError("Network error deleting policy");
      setDeleting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
            Public URL
          </p>
          <p className="font-mono text-xs text-stone-800">/policies/{p.slug}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-0.5 text-xs">
            {(["edit", "split", "preview"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold capitalize ${
                  viewMode === mode ? "bg-white text-stone-900 shadow-2xs" : "text-stone-500"
                }`}
              >
                {mode === "preview" ? <Eye className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                {mode}
              </button>
            ))}
          </div>

          <Link
            href={`/policies/${p.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Page
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-stone-600">Title</span>
          <input
            value={p.title}
            onChange={(e) => setP({ ...p, title: e.target.value })}
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-stone-600">URL Slug</span>
          <input
            value={p.slug}
            onChange={(e) => setP({ ...p, slug: e.target.value })}
            className="w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-sm"
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-stone-600">Summary</span>
        <input
          value={p.summary ?? ""}
          onChange={(e) => setP({ ...p, summary: e.target.value })}
          className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div className="space-y-1">
          <span className="text-xs font-semibold text-stone-600">Version</span>
          <div className="flex items-center gap-1.5">
            <input
              value={p.version}
              onChange={(e) => setP({ ...p, version: e.target.value })}
              className="w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-sm"
            />
            <button
              type="button"
              onClick={() => setP({ ...p, version: bumpVersion(p.version, false) })}
              className="shrink-0 rounded-lg border border-stone-200 px-2 py-2 text-[11px] font-semibold text-stone-600 hover:bg-stone-50"
              title="Bump minor version"
            >
              +.1
            </button>
            <button
              type="button"
              onClick={() => setP({ ...p, version: bumpVersion(p.version, true) })}
              className="shrink-0 rounded-lg border border-stone-200 px-2 py-2 text-[11px] font-semibold text-stone-600 hover:bg-stone-50"
              title="Bump major version"
            >
              +1.0
            </button>
          </div>
        </div>

        <label className="space-y-1">
          <span className="text-xs font-semibold text-stone-600">Effective Date</span>
          <input
            type="date"
            value={p.effective_at}
            onChange={(e) => setP({ ...p, effective_at: e.target.value })}
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
        </label>

        <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs font-semibold text-stone-700">
          <input
            type="checkbox"
            checked={p.is_published}
            onChange={(e) => setP({ ...p, is_published: e.target.checked })}
          />
          <span>Published publicly</span>
        </label>
      </div>

      {/* Markdown Editor / Preview */}
      <div className={viewMode === "split" ? "grid grid-cols-1 lg:grid-cols-2 gap-4" : ""}>
        {viewMode !== "preview" ? (
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-stone-600">Content (Markdown)</span>
            <textarea
              value={p.content}
              onChange={(e) => setP({ ...p, content: e.target.value })}
              className="h-80 w-full rounded-xl border border-stone-200 px-3 py-2.5 font-mono text-sm leading-relaxed"
            />
          </label>
        ) : null}

        {viewMode !== "edit" ? (
          <div className="space-y-1">
            <span className="text-xs font-semibold text-stone-600">Rendered Public Preview</span>
            <div className="h-80 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50/70 p-4">
              <MarkdownContent content={p.content} />
            </div>
          </div>
        ) : null}
      </div>

      {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
      {saved ? (
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Saved at {saved} — live on /policies/{p.slug}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
        {confirmDelete ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-rose-700">Delete &quot;{p.title}&quot;?</span>
            <button
              type="button"
              disabled={deleting}
              onClick={remove}
              className="rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Confirm Delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-stone-200 px-3 py-1.5 font-semibold text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Policy
          </button>
        )}

        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Policy
        </button>
      </div>
    </div>
  );
}

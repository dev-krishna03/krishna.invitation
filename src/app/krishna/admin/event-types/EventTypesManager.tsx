"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FolderPlus,
  FolderTree,
  Plus,
  Search,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  Tag,
} from "lucide-react";
import { EventIcon, ICON_OPTIONS } from "@/components/EventIcon";

type EventType = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  parent_id: string | null;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
};

type Draft = {
  name: string;
  slug: string;
  icon: string;
  parent_id: string | null;
  is_featured: boolean;
  is_active: boolean;
};

const QUICK_EMOJIS = ["💍", "🌼", "🌿", "🎶", "💎", "🎂", "🍼", "🏡", "🥂", "🪔", "💐", "🎉", "🙏", "🎊"];

export function EventTypesManager({ initial }: { initial: EventType[] }) {
  const [items, setItems] = useState<EventType[]>(initial);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<EventType | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addParent, setAddParent] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({
    name: "",
    slug: "",
    icon: "sparkles",
    parent_id: null,
    is_featured: false,
    is_active: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const topLevel = useMemo(
    () => items.filter((x) => x.parent_id === null).sort((a, b) => a.sort_order - b.sort_order),
    [items],
  );

  const byParent = useMemo(() => {
    const m = new Map<string, EventType[]>();
    for (const it of items) {
      if (it.parent_id) {
        const arr = m.get(it.parent_id) ?? [];
        arr.push(it);
        m.set(it.parent_id, arr);
      }
    }
    for (const arr of m.values()) arr.sort((a, b) => a.sort_order - b.sort_order);
    return m;
  }, [items]);

  const filteredTopLevel = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return topLevel;
    return topLevel.filter((cat) => {
      const catMatch = cat.name.toLowerCase().includes(q) || cat.slug.toLowerCase().includes(q);
      const children = byParent.get(cat.id) ?? [];
      const childMatch = children.some(
        (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
      );
      return catMatch || childMatch;
    });
  }, [topLevel, byParent, search]);

  const stats = useMemo(() => {
    const categoriesCount = topLevel.length;
    const subcategoriesCount = items.filter((i) => i.parent_id !== null).length;
    const featuredCount = items.filter((i) => i.is_featured).length;
    const activeCount = items.filter((i) => i.is_active).length;
    return { categoriesCount, subcategoriesCount, featuredCount, activeCount };
  }, [items, topLevel]);

  async function patch(id: string, body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/admin/event-types/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = (await res.json()) as { eventType?: EventType; error?: string };
    if (!res.ok || !d.eventType) {
      setNotice(null);
      setError(d.error || "Update failed");
      return null;
    }
    setItems((xs) => xs.map((x) => (x.id === d.eventType!.id ? d.eventType! : x)));
    return d.eventType;
  }

  async function reorder(siblings: EventType[]) {
    await fetch("/api/admin/event-types/reorder", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: siblings.map((x) => x.id) }),
    });
  }

  async function move(id: string, dir: -1 | 1) {
    const me = items.find((x) => x.id === id);
    if (!me) return;
    const siblings = (me.parent_id ? byParent.get(me.parent_id) : topLevel) ?? [];
    const idx = siblings.findIndex((x) => x.id === id);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= siblings.length) return;
    const next = siblings.slice();
    [next[idx], next[j]] = [next[j], next[idx]];
    setItems((xs) =>
      xs.map((x) => {
        const k = next.findIndex((n) => n.id === x.id);
        return k >= 0 ? { ...x, sort_order: k } : x;
      }),
    );
    await reorder(next);
  }

  async function remove(et: EventType) {
    if (!confirm(`Delete "${et.name}"?`)) return;
    const res = await fetch(`/api/admin/event-types/${et.id}`, { method: "DELETE" });
    const data = (await res.json()) as {
      ok: boolean;
      deactivated?: boolean;
      inUse?: number;
      childrenCount?: number;
      error?: string;
    };
    if (!res.ok) {
      setNotice(data.error || "Could not delete occasion");
      return;
    }
    if (data.deactivated) {
      setItems((xs) => xs.map((x) => (x.id === et.id ? { ...x, is_active: false } : x)));
      const reason =
        data.childrenCount && data.childrenCount > 0
          ? `contains ${data.childrenCount} sub-occasions`
          : `used by ${data.inUse} invitations`;
      setNotice(`"${et.name}" is ${reason} — deactivated instead of deleted.`);
    } else {
      setItems((xs) => xs.filter((x) => x.id !== et.id));
      setNotice(`Deleted "${et.name}".`);
    }
  }

  function openAdd(parentId: string | null = null) {
    setAddParent(parentId);
    setDraft({
      name: "",
      slug: "",
      icon: parentId ? "flower" : "sparkles",
      parent_id: parentId,
      is_featured: parentId === null,
      is_active: true,
    });
    setError(null);
    setEditing(null);
    setShowAdd(true);
  }

  function openEdit(et: EventType) {
    setDraft({
      name: et.name,
      slug: et.slug,
      icon: et.icon ?? "sparkles",
      parent_id: et.parent_id,
      is_featured: et.is_featured,
      is_active: et.is_active,
    });
    setError(null);
    setShowAdd(false);
    setEditing(et);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        const res = await fetch(`/api/admin/event-types/${editing.id}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: draft.name,
            slug: draft.slug || undefined,
            icon: draft.icon,
            parent_id: draft.parent_id,
            is_featured: draft.is_featured,
            is_active: draft.is_active,
          }),
        });
        const json = (await res.json()) as { eventType?: EventType; error?: string };
        if (!res.ok || !json.eventType) throw new Error(json.error ?? "Failed to update");
        const updated = json.eventType;
        setItems((xs) => xs.map((x) => (x.id === updated.id ? updated : x)));
        setNotice(`Updated "${updated.name}".`);
        setEditing(null);
      } else {
        const res = await fetch(`/api/admin/event-types`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: draft.name,
            slug: draft.slug || undefined,
            icon: draft.icon,
            parent_id: draft.parent_id,
            is_featured: draft.is_featured,
            is_active: draft.is_active,
          }),
        });
        const json = (await res.json()) as { eventType?: EventType; error?: string };
        if (!res.ok || !json.eventType) throw new Error(json.error ?? "Failed to create");
        const created = json.eventType;
        setItems((xs) => [...xs, created]);
        setNotice(
          created.parent_id
            ? `Created subcategory "${created.name}".`
            : `Created occasion category "${created.name}".`,
        );
        setShowAdd(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const activeDraft = showAdd || editing !== null;
  const editingHasChildren = editing ? (byParent.get(editing.id)?.length ?? 0) > 0 : false;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-[#E5D9FC] bg-gradient-to-r from-[#FAF9FD] via-white to-[#F5F1FE] p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6520EE] text-white shadow-xs">
              <FolderTree className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#12042F]">
                Occasion Categories &amp; Subcategories
              </h1>
              <p className="mt-0.5 text-xs text-[#7A7387]">
                Manage top-level celebration categories and nested subcategories shown in Landing, Gallery, Template Tags, and Create Wizard.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {topLevel.length > 0 && (
              <motion.button
                onClick={() => openAdd(topLevel[0].id)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E5D9FC] bg-white hover:bg-[#F5F1FE] px-4 py-2.5 text-xs font-bold text-[#6520EE] shadow-xs cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Subcategory</span>
              </motion.button>
            )}
            <motion.button
              onClick={() => openAdd(null)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#6520EE] hover:bg-[#5218c5] px-4 py-2.5 text-xs font-bold text-white shadow-xs cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Create Category</span>
            </motion.button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-stone-100">
          <div className="rounded-2xl bg-white border border-[#E5D9FC]/70 p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Categories</span>
            <p className="mt-0.5 text-lg font-bold text-[#12042F]">{stats.categoriesCount}</p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E5D9FC]/70 p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Subcategories</span>
            <p className="mt-0.5 text-lg font-bold text-[#6520EE]">{stats.subcategoriesCount}</p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E5D9FC]/70 p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Featured</span>
            <p className="mt-0.5 text-lg font-bold text-amber-700">{stats.featuredCount}</p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E5D9FC]/70 p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Active Total</span>
            <p className="mt-0.5 text-lg font-bold text-emerald-700">{stats.activeCount}</p>
          </div>
        </div>
      </div>

      {/* Search & Notice Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search occasion categories or subcategories..."
            className="w-full rounded-xl border border-[#E5D9FC] bg-white pl-9 pr-3 py-2 text-xs text-stone-900 outline-none focus:border-[#6520EE]"
          />
        </div>

        {notice && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {error && !activeDraft && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Categories & Subcategories Tree */}
      <ul className="space-y-4">
        <AnimatePresence initial={false}>
          {filteredTopLevel.map((et, i) => {
            const children = byParent.get(et.id) ?? [];
            return (
              <motion.li
                key={et.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className={`rounded-2xl border border-[#E5D9FC] bg-white p-4 shadow-2xs ${
                  et.is_active ? "" : "opacity-60"
                }`}
              >
                <Row
                  et={et}
                  childCount={children.length}
                  isFirst={i === 0}
                  isLast={i === filteredTopLevel.length - 1}
                  onMove={move}
                  onEdit={openEdit}
                  onRemove={remove}
                  onToggleActive={() => patch(et.id, { is_active: !et.is_active })}
                  onToggleFeatured={() => patch(et.id, { is_featured: !et.is_featured })}
                />

                {/* Nested Subcategories */}
                <div className="mt-3 ml-6 sm:ml-12 border-l-2 border-dashed border-[#E5D9FC] pl-4">
                  <ul className="space-y-2">
                    {children.map((c, j) => (
                      <motion.li
                        key={c.id}
                        layout
                        className={`rounded-xl border border-stone-200/80 bg-[#FAF9FD] p-2.5 ${
                          c.is_active ? "" : "opacity-60"
                        }`}
                      >
                        <Row
                          et={c}
                          isFirst={j === 0}
                          isLast={j === children.length - 1}
                          small
                          onMove={move}
                          onEdit={openEdit}
                          onRemove={remove}
                          onToggleActive={() => patch(c.id, { is_active: !c.is_active })}
                          onToggleFeatured={() => patch(c.id, { is_featured: !c.is_featured })}
                        />
                      </motion.li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={() => openAdd(et.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#BDA0F8] bg-white px-3 py-1.5 text-xs font-semibold text-[#6520EE] hover:bg-[#F5F1FE] cursor-pointer transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add subcategory under {et.name}</span>
                      </button>
                    </li>
                  </ul>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {/* Add / Edit Category & Subcategory Modal */}
      <AnimatePresence>
        {activeDraft && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center bg-[#12042F]/50 backdrop-blur-xs p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setShowAdd(false);
              setEditing(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl border border-[#E5D9FC] bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5F1FE] text-[#6520EE]">
                  {draft.parent_id ? <Tag className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </span>
                <h2 className="text-lg font-bold text-[#12042F]">
                  {editing
                    ? `Edit "${editing.name}"`
                    : addParent || draft.parent_id
                      ? "Create Subcategory"
                      : "Create Occasion Category"}
                </h2>
              </div>

              <div className="mt-4 space-y-3.5">
                <label className="block text-xs font-bold text-stone-700">
                  Name *
                  <input
                    value={draft.name}
                    placeholder={draft.parent_id ? "e.g. Haldi Ceremony, Cocktail Night" : "e.g. Corporate & Gala"}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium text-stone-900 focus:border-[#6520EE] focus:outline-none"
                  />
                </label>

                <label className="block text-xs font-bold text-stone-700">
                  Slug <span className="font-normal text-stone-400">(auto-generated if blank)</span>
                  <input
                    value={draft.slug}
                    placeholder={
                      draft.name ? draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : "e.g. haldi-ceremony"
                    }
                    onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs font-mono text-stone-800 focus:border-[#6520EE] focus:outline-none"
                  />
                </label>

                <div>
                  <label className="block text-xs font-bold text-stone-700">
                    Category Level / Parent Category
                  </label>
                  <select
                    value={draft.parent_id ?? ""}
                    disabled={editingHasChildren}
                    onChange={(e) => setDraft({ ...draft, parent_id: e.target.value || null })}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-900 disabled:bg-stone-100"
                  >
                    <option value="">Top-Level Occasion Category</option>
                    {topLevel
                      .filter((p) => p.id !== editing?.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          Subcategory of → {p.name}
                        </option>
                      ))}
                  </select>
                  {editingHasChildren && (
                    <p className="mt-1 text-[10px] text-amber-700">
                      This category contains subcategories, so it must remain top-level.
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-stone-700">Icon or Emoji</span>
                    <input
                      value={draft.icon}
                      onChange={(e) => setDraft({ ...draft, icon: e.target.value })}
                      placeholder="icon key or emoji"
                      className="w-32 rounded-lg border border-stone-200 px-2 py-1 text-xs font-mono text-stone-800"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDraft({ ...draft, icon: em })}
                        className={`h-7 w-7 rounded-lg border text-sm flex items-center justify-center cursor-pointer ${
                          draft.icon === em ? "border-[#6520EE] bg-[#F5F1FE]" : "border-stone-200 hover:bg-stone-50"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {ICON_OPTIONS.map((o) => (
                      <button
                        key={o.name}
                        type="button"
                        onClick={() => setDraft({ ...draft, icon: o.name })}
                        title={o.hint}
                        className={`grid aspect-square place-items-center rounded-lg border transition-colors cursor-pointer ${
                          draft.icon === o.name
                            ? "border-[#6520EE] bg-[#F5F1FE] text-[#6520EE]"
                            : "border-stone-200 text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        <EventIcon name={o.name} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.is_featured}
                      onChange={(e) => setDraft({ ...draft, is_featured: e.target.checked })}
                      className="accent-[#6520EE]"
                    />
                    Featured on Landing Page
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.is_active}
                      onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
                      className="accent-[#6520EE]"
                    />
                    Active &amp; Visible
                  </label>
                </div>

                {error && (
                  <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </p>
                )}
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdd(false);
                    setEditing(null);
                  }}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="button"
                  onClick={save}
                  disabled={!draft.name.trim() || saving}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-xl bg-[#6520EE] hover:bg-[#5218c5] px-5 py-2 text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Saving…" : editing ? "Save Changes" : draft.parent_id ? "Create Subcategory" : "Create Category"}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Row({
  et,
  childCount,
  isFirst,
  isLast,
  small,
  onMove,
  onEdit,
  onRemove,
  onToggleActive,
  onToggleFeatured,
}: {
  et: EventType;
  childCount?: number;
  isFirst: boolean;
  isLast: boolean;
  small?: boolean;
  onMove: (id: string, dir: -1 | 1) => void;
  onEdit: (e: EventType) => void;
  onRemove: (e: EventType) => void;
  onToggleActive: () => void;
  onToggleFeatured: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex flex-col">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => onMove(et.id, -1)}
          className="text-stone-400 hover:text-stone-700 disabled:opacity-25 cursor-pointer"
          title="Move up"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={isLast}
          onClick={() => onMove(et.id, 1)}
          className="text-stone-400 hover:text-stone-700 disabled:opacity-25 cursor-pointer"
          title="Move down"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <span
        className={`grid place-items-center rounded-xl bg-[#F5F1FE] text-[#6520EE] border border-[#E5D9FC] ${
          small ? "h-8 w-8 text-sm" : "h-10 w-10 text-base"
        }`}
      >
        <EventIcon name={et.icon} className={small ? "h-4 w-4" : "h-5 w-5"} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={small ? "text-xs font-bold text-stone-800" : "text-sm font-bold text-[#12042F]"}>
            {et.name}
          </span>
          <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-500">
            /{et.slug}
          </span>
          {!small && typeof childCount === "number" && (
            <span className="rounded-full bg-[#F5F1FE] px-2 py-0.5 text-[10px] font-bold text-[#6520EE]">
              {childCount} {childCount === 1 ? "subcategory" : "subcategories"}
            </span>
          )}
          {et.is_featured && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
              Featured
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-xs">
        <Toggle label="Active" on={et.is_active} onClick={onToggleActive} />
        <Toggle label="Featured" on={et.is_featured} onClick={onToggleFeatured} />
        <button
          type="button"
          onClick={() => onEdit(et)}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
        >
          <Pencil className="h-3 w-3" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => onRemove(et)}
          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
        >
          <Trash2 className="h-3 w-3" />
          Delete
        </button>
      </div>
    </div>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide cursor-pointer ${
        on ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${on ? "bg-emerald-500" : "bg-stone-400"}`} />
      {label}
    </button>
  );
}

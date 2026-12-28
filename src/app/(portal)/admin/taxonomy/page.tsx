"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { isAdmin } from "@/lib/auth/permissions";
import { User } from "@/lib/schema/user";
import { TaxonomySettingsSchema, normalizeTagList } from "@/lib/schema/taxonomy";
import { toast } from "@/lib/context/ToastContext";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import {
  Tags,
  Plus,
  Search,
  Edit3,
  Trash2,
  Save,
  X,
  Loader2,
  ShieldAlert,
  Music2,
  ListMusic,
  ArrowRight,
  Database,
} from "lucide-react";

interface TaggedDocRef {
  id: string;
  tags: string[];
}

interface TagSummary {
  key: string;
  label: string;
  inRegistry: boolean;
  tuneIds: string[];
  setlistIds: string[];
}

export default function AdminTaxonomyPage() {
  const { profile, loading: authLoading } = useAuth();
  const userIsAdmin = Boolean(profile && isAdmin(profile as unknown as User));

  const [managedTags, setManagedTags] = useState<string[]>([]);
  const [tuneDocs, setTuneDocs] = useState<TaggedDocRef[]>([]);
  const [setlistDocs, setSetlistDocs] = useState<TaggedDocRef[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [newTagInput, setNewTagInput] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingTagKey, setEditingTagKey] = useState<string | null>(null);
  const [editingTagDraft, setEditingTagDraft] = useState("");
  const [busyTagKey, setBusyTagKey] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !userIsAdmin) return;

    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount++;
      if (loadedCount >= 3) {
        setLoading(false);
      }
    };

    const unsubSettings = onSnapshot(
      doc(db, "system_config", "taxonomy_settings"),
      (snap) => {
        if (snap.exists()) {
          const parsed = TaxonomySettingsSchema.safeParse(snap.data());
          if (parsed.success) {
            setManagedTags(normalizeTagList(parsed.data.managedTags));
          }
        } else {
          setManagedTags([]);
        }
        markLoaded();
      },
      (err) => {
        console.warn("Taxonomy settings listener notice:", err);
        markLoaded();
      }
    );

    const unsubTunes = onSnapshot(
      collection(db, "tunes"),
      (snap) => {
        const list: TaggedDocRef[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const tags = Array.isArray(data.tags)
            ? data.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            : [];
          list.push({ id: d.id, tags });
        });
        setTuneDocs(list);
        markLoaded();
      },
      (err) => {
        console.warn("Tunes listener notice:", err);
        markLoaded();
      }
    );

    const unsubSetlists = onSnapshot(
      collection(db, "setlists"),
      (snap) => {
        const list: TaggedDocRef[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const tags = Array.isArray(data.tags)
            ? data.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            : [];
          list.push({ id: d.id, tags });
        });
        setSetlistDocs(list);
        markLoaded();
      },
      (err) => {
        console.warn("Setlists listener notice:", err);
        markLoaded();
      }
    );

    return () => {
      unsubSettings();
      unsubTunes();
      unsubSetlists();
    };
  }, [authLoading, userIsAdmin]);

  // Aggregate unique tags across registry, tunes, and setlists
  const tagSummaries = useMemo<TagSummary[]>(() => {
    const map = new Map<string, TagSummary>();

    const ensure = (raw: string) => {
      const trimmed = raw.trim();
      const key = trimmed.toLowerCase();
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          label: trimmed,
          inRegistry: false,
          tuneIds: [],
          setlistIds: [],
        };
        map.set(key, entry);
      }
      return entry;
    };

    managedTags.forEach((tag) => {
      const entry = ensure(tag);
      entry.inRegistry = true;
      entry.label = tag.trim();
    });

    tuneDocs.forEach((td) => {
      const seenInDoc = new Set<string>();
      td.tags.forEach((raw) => {
        const entry = ensure(raw);
        if (!seenInDoc.has(entry.key)) {
          seenInDoc.add(entry.key);
          entry.tuneIds.push(td.id);
        }
      });
    });

    setlistDocs.forEach((sd) => {
      const seenInDoc = new Set<string>();
      sd.tags.forEach((raw) => {
        const entry = ensure(raw);
        if (!seenInDoc.has(entry.key)) {
          seenInDoc.add(entry.key);
          entry.setlistIds.push(sd.id);
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [managedTags, tuneDocs, setlistDocs]);

  const filteredTags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tagSummaries;
    return tagSummaries.filter((t) => t.label.toLowerCase().includes(q));
  }, [tagSummaries, searchQuery]);

  const totalTuneAssignments = useMemo(
    () => tagSummaries.reduce((sum, t) => sum + t.tuneIds.length, 0),
    [tagSummaries]
  );

  const totalSetlistAssignments = useMemo(
    () => tagSummaries.reduce((sum, t) => sum + t.setlistIds.length, 0),
    [tagSummaries]
  );

  const saveManagedTags = async (nextTags: string[]) => {
    const normalized = normalizeTagList(nextTags);
    const payload = TaxonomySettingsSchema.parse({
      managedTags: normalized,
      updatedAt: new Date().toISOString(),
      updatedByUid: profile?.uid || "",
    });
    await setDoc(doc(db, "system_config", "taxonomy_settings"), payload, { merge: true });
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    if (managedTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Tag "${trimmed}" is already in the registry.`);
      return;
    }

    setSaving(true);
    try {
      await saveManagedTags([...managedTags, trimmed]);
      setNewTagInput("");
      toast.success(`Added tag "#${trimmed}".`);
    } catch (err) {
      console.error("Failed to add tag:", err);
      toast.error("Failed to add tag.");
    } finally {
      setSaving(false);
    }
  };

  const handleRenameTag = async (summary: TagSummary) => {
    const nextLabel = editingTagDraft.trim();
    if (!nextLabel) {
      toast.error("Tag name cannot be empty.");
      return;
    }
    if (nextLabel === summary.label) {
      setEditingTagKey(null);
      return;
    }

    setBusyTagKey(summary.key);
    try {
      const nowIso = new Date().toISOString();

      // 1. Update registry
      const nextManaged = managedTags.map((t) =>
        t.toLowerCase() === summary.key ? nextLabel : t
      );
      if (!summary.inRegistry) {
        nextManaged.push(nextLabel);
      }
      await saveManagedTags(nextManaged);

      // 2. Update all matching tunes
      const tuneUpdates = summary.tuneIds.map((tuneId) => {
        const docData = tuneDocs.find((t) => t.id === tuneId);
        if (!docData) return Promise.resolve();
        const nextTags = normalizeTagList(
          docData.tags.map((t) => (t.toLowerCase() === summary.key ? nextLabel : t))
        );
        return updateDoc(doc(db, "tunes", tuneId), { tags: nextTags, updatedAt: nowIso });
      });

      // 3. Update all matching setlists
      const setlistUpdates = summary.setlistIds.map((setlistId) => {
        const docData = setlistDocs.find((s) => s.id === setlistId);
        if (!docData) return Promise.resolve();
        const nextTags = normalizeTagList(
          docData.tags.map((t) => (t.toLowerCase() === summary.key ? nextLabel : t))
        );
        return updateDoc(doc(db, "setlists", setlistId), { tags: nextTags, updatedAt: nowIso });
      });

      await Promise.all([...tuneUpdates, ...setlistUpdates]);
      setEditingTagKey(null);
      toast.success(`Renamed "#${summary.label}" to "#${nextLabel}" across all records.`);
    } catch (err) {
      console.error("Failed to rename tag:", err);
      toast.error("Failed to rename tag everywhere.");
    } finally {
      setBusyTagKey(null);
    }
  };

  const handleDeleteTag = async (summary: TagSummary) => {
    const usageCount = summary.tuneIds.length + summary.setlistIds.length;
    const promptMsg =
      usageCount > 0
        ? `Delete tag "#${summary.label}"? It will be removed from the registry, ${summary.tuneIds.length} song(s), and ${summary.setlistIds.length} setlist(s).`
        : `Delete tag "#${summary.label}" from the taxonomy registry?`;
    if (!window.confirm(promptMsg)) return;

    setBusyTagKey(summary.key);
    try {
      const nowIso = new Date().toISOString();

      // 1. Remove from registry
      if (summary.inRegistry) {
        const nextManaged = managedTags.filter((t) => t.toLowerCase() !== summary.key);
        await saveManagedTags(nextManaged);
      }

      // 2. Remove from matching tunes
      const tuneUpdates = summary.tuneIds.map((tuneId) => {
        const docData = tuneDocs.find((t) => t.id === tuneId);
        if (!docData) return Promise.resolve();
        const nextTags = docData.tags.filter((t) => t.toLowerCase() !== summary.key);
        return updateDoc(doc(db, "tunes", tuneId), { tags: nextTags, updatedAt: nowIso });
      });

      // 3. Remove from matching setlists
      const setlistUpdates = summary.setlistIds.map((setlistId) => {
        const docData = setlistDocs.find((s) => s.id === setlistId);
        if (!docData) return Promise.resolve();
        const nextTags = docData.tags.filter((t) => t.toLowerCase() !== summary.key);
        return updateDoc(doc(db, "setlists", setlistId), { tags: nextTags, updatedAt: nowIso });
      });

      await Promise.all([...tuneUpdates, ...setlistUpdates]);
      toast.success(`Deleted tag "#${summary.label}".`);
    } catch (err) {
      console.error("Failed to delete tag:", err);
      toast.error("Failed to delete tag.");
    } finally {
      setBusyTagKey(null);
    }
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        <span>Loading taxonomy manager...</span>
      </div>
    );
  }

  if (!userIsAdmin) {
    return (
      <div className="p-8 text-rose-400 text-xs font-semibold flex items-center gap-2">
        <ShieldAlert className="w-4 h-4" />
        <span>Administrator privileges required to manage portal taxonomy and tags.</span>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        <span>Scanning songs, setlists, and tag registry...</span>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6 pb-20">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div className="space-y-1">
          <PortalBreadcrumb className="mb-2" />
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-yellow-400 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
              Admin Taxonomy
            </span>
            <span className="text-xs font-mono text-slate-400">
              {tagSummaries.length} Unique Tags
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Tags className="w-7 h-7 text-yellow-400" /> Taxonomy &amp; Tag Manager
          </h1>
          <p className="text-xs text-slate-400">
            Manage canonical tags across the entire portal. Renaming or deleting a tag updates both the registry and all linked songs and setlists automatically.
          </p>
        </div>

        <Link
          href="/admin/setlists"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-yellow-400 transition shrink-0"
        >
          <ListMusic className="w-4 h-4" />
          <span>Manage Setlist Categories</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-yellow-400" />
            <span>Total Unique Tags</span>
          </div>
          <div className="text-2xl font-black text-white mt-1">{tagSummaries.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Music2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Song Tag Assignments</span>
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-1">{totalTuneAssignments}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <ListMusic className="w-3.5 h-3.5 text-sky-400" />
            <span>Setlist Tag Assignments</span>
          </div>
          <div className="text-2xl font-black text-sky-400 mt-1">{totalSetlistAssignments}</div>
        </div>
      </div>

      {/* Add Tag & Search Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <form onSubmit={handleAddTag} className="flex items-center gap-2 flex-1">
          <input
            type="text"
            value={newTagInput}
            onChange={(e) => setNewTagInput(e.target.value)}
            placeholder="Add a new canonical tag (e.g. Crowd Favorite, Second Line)..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
          />
          <button
            type="submit"
            disabled={saving || !newTagInput.trim()}
            className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer shrink-0"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add Tag</span>
          </button>
        </form>

        <div className="relative md:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter tags..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
          />
        </div>
      </div>

      {/* Full-Width Tags List */}
      <div className="space-y-2.5">
        {filteredTags.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-2">
            <Tags className="w-8 h-8 text-slate-600 mx-auto" />
            <div className="text-sm font-bold text-white">No Tags Found</div>
            <p className="text-xs text-slate-400">
              {searchQuery.trim()
                ? "No tags match your search filter."
                : "Add your first canonical tag above or add tags to songs and setlists."}
            </p>
          </div>
        ) : (
          filteredTags.map((tag) => {
            const isEditing = editingTagKey === tag.key;
            const isBusy = busyTagKey === tag.key;

            return (
              <div
                key={tag.key}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
              >
                {isEditing ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={editingTagDraft}
                      onChange={(e) => setEditingTagDraft(e.target.value)}
                      className="flex-1 max-w-sm bg-slate-950 border border-yellow-400/60 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRenameTag(tag)}
                      className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTagKey(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="text-xs font-mono font-bold text-yellow-400 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                      #{tag.label}
                    </span>

                    {tag.inRegistry && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        Registry
                      </span>
                    )}

                    <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-full">
                      {tag.tuneIds.length} song{tag.tuneIds.length === 1 ? "" : "s"}
                    </span>

                    <span className="text-[11px] font-mono text-sky-300 bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 rounded-full">
                      {tag.setlistIds.length} setlist{tag.setlistIds.length === 1 ? "" : "s"}
                    </span>
                  </div>
                )}

                {!isEditing && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingTagKey(tag.key);
                        setEditingTagDraft(tag.label);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-yellow-400 transition cursor-pointer"
                      title="Rename tag across all songs, setlists, and registry"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Rename</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteTag(tag)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/30 text-xs font-semibold text-slate-400 hover:text-rose-400 transition cursor-pointer"
                      title="Delete tag from registry, songs, and setlists"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

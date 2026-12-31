"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { canManageSections } from "@/lib/auth/permissions";
import { User, UserSchema } from "@/lib/schema/user";
import { SectionSchema, type Section } from "@/lib/schema/section";
import { toast } from "@/lib/context/ToastContext";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import {
  Users,
  Loader2,
  Plus,
  Check,
  X,
  Music,
  Music2,
  Drum,
  Megaphone,
  AudioWaveform,
  Volume2,
  Sparkles,
  ChevronRight,
} from "lucide-react";

function getSectionIcon(id: string, name: string) {
  const key = `${id} ${name}`.toLowerCase();
  if (/perc|drum|battery|snare|cymbal|quad|tenor/.test(key)) return Drum;
  if (/sousa|tuba|helicon|bass/.test(key)) return Volume2;
  if (/trumpet|cornet|flugel|piccolo/.test(key)) return Megaphone;
  if (/tromb|baritone|euphonium/.test(key)) return AudioWaveform;
  if (/sax|clarinet|woodwind|reed|flute/.test(key)) return Music2;
  if (/aux|banner|guard|flag|cheer|cowbell|shaker|tambourine/.test(key)) return Sparkles;
  return Music;
}

export default function BandSectionsDirectoryPage() {
  const router = useRouter();
  const { profile, loading: authLoading } = useAuth();
  const canManage = Boolean(profile && canManageSections(profile));

  const [sections, setSections] = useState<Section[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Create New Section Drawer State (all editing lives on /portal/section/[sectionId])
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newSection, setNewSection] = useState({
    name: "",
    id: "",
    order: 1,
    minRecommended: 2,
    notes: "",
  });

  useEffect(() => {
    if (authLoading) return;

    const unsubSections = onSnapshot(
      collection(db, "sections"),
      (snap) => {
        const list: Section[] = [];
        snap.forEach((d) => {
          const parsed = SectionSchema.safeParse({ id: d.id, ...d.data() });
          if (parsed.success) {
            list.push(parsed.data);
          } else {
            const raw = d.data();
            list.push({
              id: d.id,
              name: raw.name || d.id,
              order: raw.order || 1,
              minRecommended: raw.minRecommended || 2,
              instruments: Array.isArray(raw.instruments) ? raw.instruments : [],
              leaderUids: Array.isArray(raw.leaderUids) ? raw.leaderUids : [],
              leaderUid: raw.leaderUid || "",
              leaderName: raw.leaderName || "",
              notes: raw.notes || "",
            } as Section);
          }
        });
        list.sort((a, b) => (a.order || 0) - (b.order || 0));
        setSections(list);
        setLoading(false);
      },
      (err) => {
        console.error("Sections listener error:", err);
        setLoading(false);
      }
    );

    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        const list: User[] = [];
        const seen = new Set<string>();
        snap.forEach((d) => {
          if (seen.has(d.id)) return;
          seen.add(d.id);
          const parsed = UserSchema.safeParse({ uid: d.id, ...d.data() });
          if (parsed.success) list.push(parsed.data);
        });
        setUsers(list);
      },
      (err) => console.warn("Users listener error:", err)
    );

    return () => {
      unsubSections();
      unsubUsers();
    };
  }, [authLoading]);

  const uniqueUsers = useMemo(() => {
    const map = new Map<string, User>();
    users.forEach((u) => map.set(u.uid, u));
    return Array.from(map.values());
  }, [users]);

  const handleStartCreate = () => {
    if (!canManage) return;
    setNewSection({
      name: "",
      id: "",
      order: sections.length + 1,
      minRecommended: 2,
      notes: "",
    });
    setIsCreating(true);
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !newSection.name.trim()) return;

    const targetId =
      newSection.id.trim().toLowerCase().replace(/\s+/g, "_") ||
      newSection.name.trim().toLowerCase().replace(/\s+/g, "_");
    if (!targetId) return;

    setIsSaving(true);
    try {
      await setDoc(
        doc(db, "sections", targetId),
        {
          id: targetId,
          name: newSection.name.trim(),
          order: Number(newSection.order) || sections.length + 1,
          minRecommended: Number(newSection.minRecommended) || 2,
          instruments: [],
          leaderUids: [],
          leaderUid: "",
          leaderName: "",
          notes: newSection.notes.trim(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      toast.success(`Created "${newSection.name.trim()}"`);
      setIsCreating(false);
      router.push(`/portal/section/${targetId}`);
    } catch (err) {
      toast.error(
        "Failed to create section: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        Loading band sections...
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <PortalBreadcrumb className="mb-2" />

      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-yellow-400 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
              {canManage ? "Band Sections" : "View Mode"}
            </span>
            <span className="text-xs font-mono text-slate-400">
              {sections.length} Section(s)
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Band Sections
          </h1>
          <p className="text-xs text-slate-400">
            {canManage
              ? "Select any section to edit settings, designate leaders, manage instruments, and assign members."
              : "Browse band sections and open any section homepage to view leaders, contacts, instruments, and roster."}
          </p>
        </div>

        {canManage && !isCreating && (
          <button
            type="button"
            onClick={handleStartCreate}
            className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Section</span>
          </button>
        )}
      </div>

      {/* Inline Create Drawer (Managers Only) */}
      {canManage && isCreating && (
        <form
          onSubmit={handleCreateSection}
          className="bg-slate-900 border border-yellow-400/40 rounded-2xl p-5 space-y-4 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Music className="w-4 h-4 text-yellow-400" />
              <span>Create New Band Section</span>
            </h2>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Section Name *
              </label>
              <input
                type="text"
                required
                value={newSection.name}
                onChange={(e) =>
                  setNewSection({ ...newSection, name: e.target.value })
                }
                placeholder="e.g. Sousaphones & Tubas"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Slug (optional)
              </label>
              <input
                type="text"
                value={newSection.id}
                onChange={(e) =>
                  setNewSection({ ...newSection, id: e.target.value })
                }
                placeholder="e.g. sousaphones"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Order
              </label>
              <input
                type="number"
                min={1}
                value={newSection.order}
                onChange={(e) =>
                  setNewSection({
                    ...newSection,
                    order: Number(e.target.value),
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">
              Notes / Description
            </label>
            <textarea
              rows={2}
              value={newSection.notes}
              onChange={(e) =>
                setNewSection({ ...newSection, notes: e.target.value })
              }
              placeholder="Brief overview (you can configure leaders, instruments, and members on the section page after creating)."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3 py-1.5 text-xs text-slate-400 hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-1.5 rounded-lg text-xs flex items-center gap-1 transition disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? "Creating..." : "Create & Open Section"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Sections Directory Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {sections.map((section) => {
          const sectionMembers = uniqueUsers.filter(
            (u) => u.sectionId === section.id
          );
          const instrumentsList = section.instruments || [];
          const SectionIcon = getSectionIcon(section.id, section.name);

          return (
            <Link
              key={section.id}
              href={`/portal/section/${section.id}`}
              className="group bg-slate-900 border border-slate-800 hover:border-yellow-400/40 rounded-2xl p-5 space-y-4 shadow-lg flex flex-col justify-between transition"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-950 text-yellow-400 border border-slate-800 group-hover:border-yellow-400/40 shrink-0 transition">
                      <SectionIcon className="w-4 h-4" />
                    </span>
                    <h3 className="font-bold text-white group-hover:text-yellow-400 text-base truncate transition">
                      {section.name}
                    </h3>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-yellow-400 shrink-0 transition" />
                </div>

                {section.notes && (
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {section.notes}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                    <Users className="w-3 h-3 text-slate-500" />
                    <span className="text-slate-300 font-semibold">
                      {sectionMembers.length}
                    </span>
                    <span>rostered</span>
                  </div>
                  <div className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                    <span>Min Quorum: {section.minRecommended || 2}</span>
                  </div>
                </div>

                {/* Instruments Preview */}
                <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-800/60">
                  {instrumentsList.slice(0, 6).map((inst) => (
                    <span
                      key={inst}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300 font-medium"
                    >
                      {inst}
                    </span>
                  ))}
                  {instrumentsList.length > 6 && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-400">
                      +{instrumentsList.length - 6} more
                    </span>
                  )}
                  {instrumentsList.length === 0 && (
                    <span className="text-[10px] text-slate-500 italic">
                      No instruments registered
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="text-[11px] text-slate-500">
                    Section Leader:
                  </span>
                  <span className="font-semibold text-yellow-400 truncate max-w-[170px]">
                    {section.leaderName || section.leaderUid || "Unassigned"}
                  </span>
                </div>

                <div className="w-full bg-amber-400/10 group-hover:bg-amber-400 border border-amber-400/30 group-hover:border-amber-400 text-amber-300 group-hover:text-slate-950 rounded-xl py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors">
                  <span className="group-hover:text-slate-950">
                    {canManage ? "Open & Manage Section" : "Open Section Homepage"}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:text-slate-950" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState, useMemo, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { canManageSections } from "@/lib/auth/permissions";
import {
  SectionSchema,
  DEFAULT_SECTION_INSTRUMENTS,
  type Section,
} from "@/lib/schema/section";
import { UserSchema, type User } from "@/lib/schema/user";
import { toast } from "@/lib/context/ToastContext";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import {
  ArrowLeft,
  AudioWaveform,
  Check,
  Drum,
  Edit2,
  Loader2,
  Mail,
  Megaphone,
  Music,
  Music2,
  Plus,
  Shield,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from "lucide-react";

function renderSectionIcon(id: string, name: string, className = "w-4 h-4") {
  const key = `${id} ${name}`.toLowerCase();
  if (/perc|drum|battery|snare|cymbal|quad|tenor/.test(key)) return <Drum className={className} />;
  if (/sousa|tuba|helicon|bass/.test(key)) return <Volume2 className={className} />;
  if (/trumpet|cornet|flugel|piccolo/.test(key)) return <Megaphone className={className} />;
  if (/tromb|baritone|euphonium/.test(key)) return <AudioWaveform className={className} />;
  if (/sax|clarinet|woodwind|reed|flute/.test(key)) return <Music2 className={className} />;
  if (/aux|banner|guard|flag|cheer|cowbell|shaker|tambourine/.test(key)) return <Sparkles className={className} />;
  return <Music className={className} />;
}

export default function BandSectionHomePage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const { sectionId } = use(params);
  const router = useRouter();
  const { profile, loading: authLoading } = useAuth();
  const canManage = Boolean(profile && canManageSections(profile));

  const [section, setSection] = useState<Section | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit Section Drawer State
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<{
    name: string;
    order: number;
    minRecommended: number;
    notes: string;
    leaderUids: string[];
  }>({
    name: "",
    order: 1,
    minRecommended: 2,
    notes: "",
    leaderUids: [],
  });

  // Instrument & Member Assignment State
  const [newInstrument, setNewInstrument] = useState("");
  const [selectedUserToAdd, setSelectedUserToAdd] = useState("");

  useEffect(() => {
    if (authLoading || !sectionId) return;

    const unsubSection = onSnapshot(
      doc(db, "sections", sectionId),
      (snap) => {
        if (snap.exists()) {
          const parsed = SectionSchema.safeParse({
            id: snap.id,
            ...snap.data(),
          });
          if (parsed.success) {
            setSection(parsed.data);
          } else {
            setSection({
              id: snap.id,
              name: snap.data().name || snap.id,
              order: snap.data().order || 1,
              minRecommended: snap.data().minRecommended || 2,
              instruments: Array.isArray(snap.data().instruments) ? snap.data().instruments : [],
              leaderUids: Array.isArray(snap.data().leaderUids) ? snap.data().leaderUids : [],
              leaderUid: snap.data().leaderUid || "",
              leaderName: snap.data().leaderName || "",
              notes: snap.data().notes || "",
            } as Section);
          }
        } else {
          setSection(null);
        }
        setLoading(false);
      },
      (err) => {
        console.error("Section load error:", err);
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
        list.sort((a, b) =>
          (a.displayName || "").localeCompare(b.displayName || "")
        );
        setUsers(list);
      },
      (err) => console.warn("Users listener error:", err)
    );

    return () => {
      unsubSection();
      unsubUsers();
    };
  }, [authLoading, sectionId]);

  const sectionMembers = useMemo(
    () => users.filter((u) => u.sectionId === sectionId),
    [users, sectionId]
  );

  const nonSectionMembers = useMemo(
    () => users.filter((u) => u.sectionId !== sectionId),
    [users, sectionId]
  );

  const leaderUids = useMemo(() => {
    if (!section) return new Set<string>();
    const set = new Set<string>(section.leaderUids || []);
    if (section.leaderUid) set.add(section.leaderUid);
    return set;
  }, [section]);

  const leaders = useMemo(
    () => users.filter((u) => leaderUids.has(u.uid)),
    [users, leaderUids]
  );

  const handleStartEdit = () => {
    if (!canManage || !section) return;
    setFormData({
      name: section.name || "",
      order: section.order || 1,
      minRecommended: section.minRecommended || 2,
      notes: section.notes || "",
      leaderUids: Array.from(leaderUids),
    });
    setIsEditing(true);
  };

  const toggleFormLeader = (uid: string) => {
    setFormData((prev) => {
      const next = new Set(prev.leaderUids);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return { ...prev, leaderUids: Array.from(next) };
    });
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !section || !formData.name.trim()) return;

    setIsSaving(true);
    try {
      const primaryLeaderUid = formData.leaderUids[0] || "";
      const primaryLeader = users.find((u) => u.uid === primaryLeaderUid);

      await setDoc(
        doc(db, "sections", section.id),
        {
          id: section.id,
          name: formData.name.trim(),
          order: Number(formData.order) || 1,
          minRecommended: Number(formData.minRecommended) || 1,
          notes: formData.notes.trim(),
          leaderUids: formData.leaderUids,
          leaderUid: primaryLeaderUid,
          leaderName: primaryLeader?.displayName || "",
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      toast.success("Section updated!");
      setIsEditing(false);
    } catch (err) {
      toast.error(
        "Failed to save section: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSection = async () => {
    if (!canManage || !section) return;
    if (!confirm(`Delete section "${section.name}"? This cannot be undone.`)) return;

    try {
      await deleteDoc(doc(db, "sections", section.id));
      toast.success(`Section "${section.name}" deleted.`);
      router.push("/admin/sections");
    } catch (err) {
      toast.error(
        "Failed to delete section: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  const handleAddInstrument = async () => {
    if (!canManage || !section) return;
    const trimmed = newInstrument.trim();
    if (!trimmed) return;
    const current = section.instruments || [];
    if (current.includes(trimmed)) {
      toast.info(`"${trimmed}" is already in this section.`);
      return;
    }
    try {
      await updateDoc(doc(db, "sections", section.id), {
        instruments: [...current, trimmed],
        updatedAt: new Date().toISOString(),
      });
      setNewInstrument("");
      toast.success(`Added "${trimmed}" to ${section.name}`);
    } catch (err) {
      toast.error(
        "Failed to add instrument: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  const handleRemoveInstrument = async (instName: string) => {
    if (!canManage || !section) return;
    try {
      await updateDoc(doc(db, "sections", section.id), {
        instruments: (section.instruments || []).filter((i) => i !== instName),
        updatedAt: new Date().toISOString(),
      });
      toast.success(`Removed "${instName}" from ${section.name}`);
    } catch (err) {
      toast.error(
        "Failed to remove instrument: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  const handleApplyPreset = async () => {
    if (!canManage || !section) return;
    const lookup = (section.id || section.name)
      .toLowerCase()
      .replace(/[^a-z]/g, "");
    const matchedKey = Object.keys(DEFAULT_SECTION_INSTRUMENTS).find(
      (k) => lookup.includes(k) || k.includes(lookup)
    );

    if (matchedKey && DEFAULT_SECTION_INSTRUMENTS[matchedKey]) {
      const preset = DEFAULT_SECTION_INSTRUMENTS[matchedKey];
      const merged = Array.from(
        new Set([...(section.instruments || []), ...preset])
      );
      try {
        await updateDoc(doc(db, "sections", section.id), {
          instruments: merged,
          updatedAt: new Date().toISOString(),
        });
        toast.success(`Applied ${preset.length} preset instruments for ${section.name}`);
      } catch (err) {
        toast.error(
          "Failed to apply preset: " +
            (err instanceof Error ? err.message : String(err))
        );
      }
    } else {
      toast.info("No automatic instrument preset matched for this section.");
    }
  };

  const handleAssignUserToSection = async () => {
    if (!canManage || !section || !selectedUserToAdd) return;
    const targetUser = users.find((u) => u.uid === selectedUserToAdd);
    if (!targetUser) return;

    try {
      await updateDoc(doc(db, "users", selectedUserToAdd), {
        sectionId: section.id,
        updatedAt: new Date().toISOString(),
      });
      toast.success(`Assigned ${targetUser.displayName} to ${section.name}`);
      setSelectedUserToAdd("");
    } catch (err) {
      toast.error(
        "Failed to assign member: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  const handleRemoveUserFromSection = async (member: User) => {
    if (!canManage || !section) return;
    if (!confirm(`Remove ${member.displayName} from ${section.name}?`)) return;

    try {
      await updateDoc(doc(db, "users", member.uid), {
        sectionId: null,
        updatedAt: new Date().toISOString(),
      });
      toast.success(`Removed ${member.displayName} from section.`);
    } catch (err) {
      toast.error(
        "Failed to unassign member: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  const handleToggleMemberInstrument = async (member: User, instrument: string) => {
    if (!canManage) return;
    const current = new Set(member.instruments || []);
    let nextSelected = member.selectedInstrument || "";

    if (current.has(instrument)) {
      current.delete(instrument);
      if (nextSelected === instrument) {
        nextSelected = Array.from(current)[0] || "";
      }
    } else {
      current.add(instrument);
      if (!nextSelected) nextSelected = instrument;
    }

    try {
      await updateDoc(doc(db, "users", member.uid), {
        instruments: Array.from(current),
        selectedInstrument: nextSelected,
        updatedAt: new Date().toISOString(),
      });
      toast.success(`Updated instruments for ${member.displayName || "member"}`);
    } catch (err) {
      toast.error(
        "Failed to update instruments: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  const handleSetMemberSelectedInstrument = async (member: User, instrument: string) => {
    if (!canManage) return;
    const current = new Set(member.instruments || []);
    current.add(instrument);
    const updatedList = [
      instrument,
      ...Array.from(current).filter((i) => i !== instrument),
    ];

    try {
      await updateDoc(doc(db, "users", member.uid), {
        selectedInstrument: instrument,
        instruments: updatedList,
        updatedAt: new Date().toISOString(),
      });
      toast.success(
        `Set active instrument to "${instrument}" for ${member.displayName}`
      );
    } catch (err) {
      toast.error(
        "Failed to update active instrument: " +
          (err instanceof Error ? err.message : String(err))
      );
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        Loading band section...
      </div>
    );
  }

  if (!section) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <Music className="w-8 h-8 text-slate-600 mx-auto" />
          <h1 className="text-lg font-bold text-white">Section Not Found</h1>
          <p className="text-xs text-slate-400">
            This band section does not exist or may have been removed.
          </p>
          <Link
            href="/admin/sections"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-bold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Band Sections</span>
          </Link>
        </div>
      </div>
    );
  }

  const instrumentsList = section.instruments || [];

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <PortalBreadcrumb
        section="Personnel & Attendance"
        pageTitle="Band Sections"
        pageHref="/admin/sections"
        subPage={section.name}
      />

      {/* Section Hero Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-950 text-yellow-400 border border-slate-800">
              {renderSectionIcon(section.id, section.name)}
            </span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-2.5 py-0.5 rounded-full">
              Band Section
            </span>
            {!canManage && (
              <span className="text-[10px] font-mono uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700 px-2.5 py-0.5 rounded-full">
                View Mode
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {section.name}
          </h1>
          {section.notes && (
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
              {section.notes}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
              <Users className="w-3.5 h-3.5 text-yellow-400" />
              <strong className="text-white">{sectionMembers.length}</strong> rostered
            </span>
            <span className="inline-flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
              Min Quorum: <strong className="text-white">{section.minRecommended || 2}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
              <Music className="w-3.5 h-3.5 text-yellow-400" />
              <strong className="text-white">{instrumentsList.length}</strong> instruments
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/sections"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white text-xs font-bold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Sections</span>
          </Link>
          {canManage && !isEditing && (
            <button
              type="button"
              onClick={handleStartEdit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-bold transition cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Section</span>
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={handleDeleteSection}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-rose-500/10 border border-slate-700 hover:border-rose-500/40 text-rose-400 hover:text-rose-300 text-xs font-bold transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Edit Section Drawer (Managers Only) */}
      {canManage && isEditing && (
        <form
          onSubmit={handleSaveSection}
          className="bg-slate-900 border border-yellow-400/40 rounded-2xl p-5 space-y-4 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Edit2 className="w-4 h-4 text-yellow-400" />
              <span>Edit Section Settings &amp; Leaders</span>
            </h2>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Section Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Display Order
              </label>
              <input
                type="number"
                min={1}
                value={formData.order}
                onChange={(e) =>
                  setFormData({ ...formData, order: Number(e.target.value) })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Min Quorum Recommended
              </label>
              <input
                type="number"
                min={1}
                value={formData.minRecommended}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    minRecommended: Number(e.target.value),
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1">
              Section Description / Notes
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              placeholder="Overview, rehearsal expectations, or section guidance..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
            />
          </div>

          {/* Section Leaders Picker */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="text-[11px] font-semibold text-slate-300 block">
              Designate Section Leaders (Select from roster)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-800">
              {users.map((user) => {
                const isLeader = formData.leaderUids.includes(user.uid);
                const isMember = user.sectionId === section.id;

                return (
                  <div
                    key={user.uid}
                    onClick={() => toggleFormLeader(user.uid)}
                    className={`cursor-pointer p-2 rounded-lg border text-xs flex flex-col justify-between gap-1 transition select-none ${
                      isLeader
                        ? "border-yellow-400 bg-yellow-400/10 text-white"
                        : isMember
                        ? "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600"
                        : "border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-400 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold truncate">
                        {user.displayName || "Unnamed"}
                      </span>
                      {isLeader && (
                        <Check className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 truncate">
                      {user.selectedInstrument ||
                        user.instruments?.[0] ||
                        user.sectionId ||
                        "musician"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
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
              <span>{isSaving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Section Leaders & Contacts */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Star className="w-4 h-4 text-yellow-400" />
            <span>
              Section Leader{leaders.length === 1 ? "" : "s"} &amp; Contacts
            </span>
          </h2>
          {canManage && !isEditing && (
            <button
              type="button"
              onClick={handleStartEdit}
              className="text-[11px] font-bold text-yellow-400 hover:text-yellow-300 cursor-pointer"
            >
              Edit Leaders
            </button>
          )}
        </div>
        {leaders.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {leaders.map((leader) => (
              <div
                key={leader.uid}
                className="bg-slate-950 border border-yellow-400/25 rounded-xl p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white text-xs truncate">
                    {leader.displayName || "Unnamed Member"}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {leader.selectedInstrument ||
                      leader.instruments?.[0] ||
                      "Section Leader"}
                  </div>
                </div>
                {leader.email && (
                  <a
                    href={`mailto:${leader.email}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 text-yellow-400 text-[11px] font-bold transition shrink-0"
                    title={`Email ${leader.displayName || leader.email}`}
                  >
                    <Mail className="w-3 h-3" />
                    <span>Email</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">
            {section.leaderName || "No section leader assigned yet."}
          </p>
        )}
      </div>

      {/* Section Instruments Pool (Editable for Managers) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Music className="w-4 h-4 text-yellow-400" />
            <span>Section Instruments ({instrumentsList.length})</span>
          </h2>
          {canManage && (
            <button
              type="button"
              onClick={handleApplyPreset}
              className="text-xs text-yellow-400 hover:text-yellow-300 font-semibold flex items-center gap-1 self-start sm:self-auto cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apply Standard Preset</span>
            </button>
          )}
        </div>

        {canManage && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newInstrument}
              onChange={(e) => setNewInstrument(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddInstrument();
                }
              }}
              placeholder="e.g. Bass Trombone, Snare Drum, Flugelhorn..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
            />
            <button
              type="button"
              onClick={handleAddInstrument}
              className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Instrument</span>
            </button>
          </div>
        )}

        {instrumentsList.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {instrumentsList.map((inst) => (
              <span
                key={inst}
                className="text-xs px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 font-medium inline-flex items-center gap-1.5"
              >
                <Music className="w-3 h-3 text-yellow-400 shrink-0" />
                <span>{inst}</span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleRemoveInstrument(inst)}
                    title={`Remove ${inst}`}
                    className="text-slate-500 hover:text-rose-400 p-0.5 rounded transition cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">
            No instruments registered for this section yet.
          </p>
        )}
      </div>

      {/* Section Roster & Member Instrument Assignments */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-yellow-400" />
            <span>
              Section Roster{canManage ? " & Instrument Assignments" : ""} ({sectionMembers.length})
            </span>
          </h2>
          {canManage && (
            <p className="text-[11px] text-slate-400 mt-1">
              Assign musicians to this section, toggle instruments they play, and star their active gig instrument.
            </p>
          )}
        </div>

        {/* Assign Musician Controls (Managers Only) */}
        {canManage && (
          <div className="flex flex-col sm:flex-row gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
            <select
              value={selectedUserToAdd}
              onChange={(e) => setSelectedUserToAdd(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
            >
              <option value="">-- Choose Musician from Roster --</option>
              {nonSectionMembers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName} {u.realName ? `(${u.realName})` : ""} -{" "}
                  {u.sectionId ? `Current: ${u.sectionId}` : "Unassigned"}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAssignUserToSection}
              disabled={!selectedUserToAdd}
              className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-40 cursor-pointer shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Assign to Section</span>
            </button>
          </div>
        )}

        {sectionMembers.length > 0 ? (
          <div className="space-y-3">
            {sectionMembers.map((member) => {
              const isLeader = leaderUids.has(member.uid);
              const memberInstruments = member.instruments || [];
              const activeInst =
                member.selectedInstrument || memberInstruments[0] || "";

              return (
                <div
                  key={member.uid}
                  className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">
                          {member.displayName || "Unnamed Member"}
                        </span>
                        {isLeader && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-yellow-400/15 text-yellow-300 border border-yellow-400/30 font-bold">
                            <Shield className="w-2.5 h-2.5" /> Leader
                          </span>
                        )}
                        {member.email && (
                          <a
                            href={`mailto:${member.email}`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-yellow-400 transition"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{member.email}</span>
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span>Active Instrument:</span>
                        {activeInst ? (
                          <span className="text-xs font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                            {activeInst}
                          </span>
                        ) : (
                          <span className="text-slate-500 italic">None selected</span>
                        )}
                      </div>
                    </div>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleRemoveUserFromSection(member)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-rose-500/40 hover:bg-rose-500/10 text-slate-400 hover:text-rose-300 text-xs font-semibold self-start sm:self-auto transition flex items-center gap-1 cursor-pointer shrink-0"
                        title="Remove from section"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  {/* Instrument Assignment Controls (Managers) vs Read-only List (Members) */}
                  {canManage ? (
                    <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                      <span className="text-[11px] font-semibold text-slate-400 block">
                        Assigned Section Instruments:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {instrumentsList.map((inst) => {
                          const isAssigned = memberInstruments.includes(inst);
                          const isCurrentActive = activeInst === inst;

                          return (
                            <div
                              key={inst}
                              className={`text-xs rounded-xl border p-1.5 px-2.5 flex items-center gap-2 transition ${
                                isAssigned
                                  ? "bg-slate-900 border-yellow-400/40 text-white"
                                  : "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleMemberInstrument(member, inst)
                                }
                                className="flex items-center gap-1.5 font-medium cursor-pointer"
                                title={
                                  isAssigned
                                    ? "Click to unassign"
                                    : "Click to assign"
                                }
                              >
                                <div
                                  className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                    isAssigned
                                      ? "bg-yellow-400 border-yellow-400 text-slate-950"
                                      : "border-slate-700"
                                  }`}
                                >
                                  {isAssigned && (
                                    <Check className="w-2.5 h-2.5 stroke-3" />
                                  )}
                                </div>
                                <span>{inst}</span>
                              </button>

                              {isAssigned && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetMemberSelectedInstrument(
                                      member,
                                      inst
                                    )
                                  }
                                  title={
                                    isCurrentActive
                                      ? "Active gig instrument"
                                      : "Set as active gig instrument"
                                  }
                                  className={`p-1 rounded-md transition cursor-pointer ${
                                    isCurrentActive
                                      ? "text-yellow-400 bg-yellow-400/10"
                                      : "text-slate-500 hover:text-yellow-400"
                                  }`}
                                >
                                  <Star
                                    className={`w-3 h-3 ${
                                      isCurrentActive
                                        ? "fill-yellow-400 text-yellow-400"
                                        : ""
                                    }`}
                                  />
                                </button>
                              )}
                            </div>
                          );
                        })}

                        {instrumentsList.length === 0 && (
                          <span className="text-xs text-slate-500 italic">
                            Add instruments in the Section Instruments card above to assign them to members.
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    memberInstruments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800/80">
                        {memberInstruments.map((inst) => (
                          <span
                            key={inst}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 font-medium"
                          >
                            {inst}
                          </span>
                        ))}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">
            No members currently rostered in this section.
          </p>
        )}
      </div>
    </div>
  );
}

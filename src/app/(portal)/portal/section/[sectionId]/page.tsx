"use client";

import React, { useEffect, useState, useMemo, use } from "react";
import Link from "next/link";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { canManageSections } from "@/lib/auth/permissions";
import { SectionSchema, type Section } from "@/lib/schema/section";
import { UserSchema, type User } from "@/lib/schema/user";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import {
  ArrowLeft,
  Loader2,
  Mail,
  Music,
  Shield,
  Star,
  Users,
  Settings,
} from "lucide-react";

export default function BandSectionHomePage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const { sectionId } = use(params);
  const { profile, loading: authLoading } = useAuth();
  const canManage = Boolean(profile && canManageSections(profile));

  const [section, setSection] = useState<Section | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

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
            <span className="text-[10px] font-mono font-bold bg-slate-950 text-yellow-400 border border-slate-800 px-2 py-0.5 rounded">
              #{section.order}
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
          {canManage && (
            <Link
              href="/admin/sections"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-bold transition"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Manage in Studio</span>
            </Link>
          )}
        </div>
      </div>

      {/* Section Leaders & Contacts */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Star className="w-4 h-4 text-yellow-400" />
          <span>Section Leader{leaders.length === 1 ? "" : "s"} &amp; Contacts</span>
        </h2>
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
                    {leader.selectedInstrument || leader.instruments?.[0] || "Section Leader"}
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

      {/* Instruments Pool */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Music className="w-4 h-4 text-yellow-400" />
          <span>Section Instruments ({instrumentsList.length})</span>
        </h2>
        {instrumentsList.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {instrumentsList.map((inst) => (
              <span
                key={inst}
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-medium inline-flex items-center gap-1.5"
              >
                <Music className="w-3 h-3 text-yellow-400" />
                {inst}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic">
            No instruments registered for this section yet.
          </p>
        )}
      </div>

      {/* Section Roster */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-yellow-400" />
          <span>Section Roster ({sectionMembers.length})</span>
        </h2>
        {sectionMembers.length > 0 ? (
          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60">
            {sectionMembers.map((member) => {
              const isLeader = leaderUids.has(member.uid);
              return (
                <div
                  key={member.uid}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {member.displayName || "Unnamed Member"}
                      </span>
                      {isLeader && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-yellow-400/15 text-yellow-300 border border-yellow-400/30 font-bold">
                          <Shield className="w-2.5 h-2.5" /> Leader
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {(member.instruments && member.instruments.length > 0
                        ? member.instruments.join(", ")
                        : member.selectedInstrument) || "No instruments assigned"}
                    </div>
                  </div>
                  {member.email && (
                    <a
                      href={`mailto:${member.email}`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 hover:text-yellow-400 transition shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{member.email}</span>
                    </a>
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

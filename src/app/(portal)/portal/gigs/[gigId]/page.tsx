"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  doc,
  onSnapshot,
  setDoc,
  collection,
  getDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import {
  Clock,
  MapPin,
  Users,
  ListMusic,
  DollarSign,
  ArrowLeft,
  Check,
  CheckCircle2,
  X,
  HelpCircle,
  Loader2,
  AlertCircle,
  MessageSquare,
  Navigation,
  Plus,
  ExternalLink,
  Heart,
  Landmark,
  Globe,
  Lock,
  Edit3,
  Save,
  Sparkles,
  Quote,
} from "lucide-react";
import CommentsStream from "@/components/portal/CommentsStream";
import { canManageGigs, canManageSetlists } from "@/lib/auth/permissions";
import { User } from "@/lib/schema/user";
import { SetlistTuneItem } from "@/lib/schema/setlist";
import GigSetlistAssignmentModal from "@/components/portal/GigSetlistAssignmentModal";
import { GigCompensationType } from "@/lib/schema/gig";
import { GigRsvpSchema, type GigRsvp } from "@/lib/schema/rsvp";
import { Section, SectionSchema } from "@/lib/schema/section";
import { toast } from "@/lib/context/ToastContext";
import { dispatchPortalInteraction } from "@/lib/metrics/usageTracker";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import { useUserBlackouts } from "@/lib/portal/useUserBlackouts";
import InMyBlackoutChip from "@/components/portal/InMyBlackoutChip";
import OnHiatusChip from "@/components/portal/OnHiatusChip";
import { isGigInPast } from "@/lib/utils/dateTimeFormat";

interface SetlistItem {
  id: string;
  title: string;
  artist?: string;
  keySignature?: string;
  tempoBpm?: number;
  notes?: string;
}

interface SetGroup {
  id: string;
  setName: string;
  items: SetlistItem[];
}

interface GigDetail {
  id: string;
  date: string;
  status: string;
  publicDescription?: string;
  internalDescription?: string;
  debrief?: string;
  isDebriefPublic?: boolean;
  debriefUpdatedAt?: string;
  debriefUpdatedBy?: string;
  debriefUpdatedByName?: string;
  publicDetails?: {
    title: string;
    venue: string;
    venueAddress?: string;
    description?: string;
    showExternalDirections?: boolean;
  };
  internalLogistics?: {
    title: string;
    callTime: string;
    downbeat: string;
    attire?: string;
    unloadingAddress?: string;
    parkingNotes?: string;
    compensation?: number;
    compensationType?: GigCompensationType;
    description?: string;
    setlistId?: string;
    setlistName?: string;
    setlistTitle?: string;
  };
  financials?: {
    totalFee?: number;
    compensationType?: GigCompensationType;
    settlementType?: string;
    bandFundCut?: number;
    fixedPerformerAmount?: number;
    payouts?: Record<string, unknown>;
    notes?: string;
  };
  setlistId?: string;
  setlistName?: string;
  setlistTitle?: string;
  setlist?: (SetGroup | SetlistTuneItem)[];
}

type MusicianRsvp = GigRsvp;

export default function MusicianGigDetailPage() {
  const router = useRouter();
  const rawParams = useParams();

  const gigId = Array.isArray(rawParams?.gigId)
    ? rawParams.gigId[0]
    : (rawParams?.gigId as string) || "";

  const { firebaseUser, profile } = useAuth();
  const { isDateInBlackout } = useUserBlackouts();
  const [gig, setGig] = useState<GigDetail | null>(null);
  const [stageSetlistInfo, setStageSetlistInfo] = useState<{
    templateName?: string;
    templateId?: string;
    name?: string;
    title?: string;
  } | null>(null);
  const [rsvps, setRsvps] = useState<MusicianRsvp[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  // Only start in loading state if gigId exists to fetch
  const [loading, setLoading] = useState(Boolean(gigId));
  const [error, setError] = useState<string | null>(null);
  const [isUpdatingRsvp, setIsUpdatingRsvp] = useState(false);
  const [isTogglingNav, setIsTogglingNav] = useState(false);
  const [isManagingSetlist, setIsManagingSetlist] = useState(false);
  const [isEditingDebrief, setIsEditingDebrief] = useState(false);
  const [debriefDraft, setDebriefDraft] = useState("");
  const [isDebriefPublicDraft, setIsDebriefPublicDraft] = useState(false);
  const [isSavingDebrief, setIsSavingDebrief] = useState(false);

  useEffect(() => {
    if (!gigId) return;

    let isMounted = true;

    // 1. Initial direct fetch guarantees loading flag clears immediately
    const fetchDirect = async () => {
      try {
        const gigRef = doc(db, "gigs", gigId);
        const gigSnap = await getDoc(gigRef);

        if (isMounted) {
          if (gigSnap.exists()) {
            const data = gigSnap.data();
            const detail = { id: gigSnap.id, ...data } as GigDetail;
            setGig(detail);
            setDebriefDraft(detail.debrief || "");
            setIsDebriefPublicDraft(Boolean(detail.isDebriefPublic));
          } else {
            setGig(null);
          }
          setLoading(false);
        }
      } catch (err) {
        console.error("Direct gig fetch error:", err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      }
    };

    fetchDirect();

    // 2. Real-time listener for gig updates
    const unsubGig = onSnapshot(
      doc(db, "gigs", gigId),
      (snap) => {
        if (isMounted) {
          if (snap.exists()) {
            const data = snap.data();
            const detail = { id: snap.id, ...data } as GigDetail;
            setGig(detail);
          } else {
            setGig(null);
          }
          setLoading(false);
        }
      },
      (err) => {
        console.error("Snapshot error on gig:", err);
        if (isMounted) {
          setLoading(false);
        }
      },
    );

    // 3. Real-time listener for RSVP subcollection
    const unsubRsvps = onSnapshot(
      collection(db, "gigs", gigId, "rsvps"),
      (snap) => {
        if (isMounted) {
          const list: MusicianRsvp[] = [];
          snap.forEach((d) => {
            const parsed = GigRsvpSchema.safeParse({ gigId, uid: d.id, ...d.data() });
            if (parsed.success) {
              list.push(parsed.data);
            }
          });
          setRsvps(list);
        }
      },
      (err) => {
        console.warn("Snapshot error on RSVPs subcollection:", err);
      },
    );

    // 4. Real-time listener for stage view setlist document
    const unsubStageSetlist = onSnapshot(
      doc(db, "setlists", gigId),
      (snap) => {
        if (isMounted) {
          if (snap.exists()) {
            setStageSetlistInfo(
              snap.data() as {
                templateName?: string;
                templateId?: string;
                name?: string;
                title?: string;
              }
            );
          } else {
            setStageSetlistInfo(null);
          }
        }
      },
      (err) => {
        console.warn("Notice: stage setlist listener note:", err);
      }
    );

    // 4. Real-time listener for band sections
    const unsubSections = onSnapshot(
      collection(db, "sections"),
      (snap) => {
        if (isMounted) {
          const list: Section[] = [];
          snap.forEach((d) => {
            const parsed = SectionSchema.safeParse({ id: d.id, ...d.data() });
            if (parsed.success) list.push(parsed.data);
          });
          list.sort((a, b) => (a.order || 0) - (b.order || 0));
          setSections(list);
        }
      },
      (err) => {
        console.warn("Notice: sections listener note:", err);
      }
    );

    return () => {
      isMounted = false;
      unsubGig();
      unsubRsvps();
      unsubStageSetlist();
      unsubSections();
    };
  }, [gigId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        Loading call sheet...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="inline-flex p-3 rounded-full bg-rose-500/10 text-rose-400 mb-2">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-white font-bold text-sm">
          Failed to load performance call sheet
        </h2>
        <p className="text-xs text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => router.push("/portal")}
          className="bg-slate-800 hover:bg-slate-700 text-white font-semibold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Portal
        </button>
      </div>
    );
  }

  if (!gig) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="text-slate-400 text-xs">
          Gig with ID{" "}
          <span className="font-mono text-yellow-400">&quot;{gigId}&quot;</span>{" "}
          not found in database.
        </div>
        <button
          type="button"
          onClick={() => router.push("/portal")}
          className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Home Base
        </button>
      </div>
    );
  }

  const myRsvp = rsvps.find((r) => r.uid === firebaseUser?.uid);
  const isBlackedOut = isDateInBlackout(gig?.date);
  const isPast = isGigInPast(gig);
  const isOnHiatus = Boolean(profile?.onHiatus || profile?.status === "hiatus");
  const isRsvpDisabled = isUpdatingRsvp || isBlackedOut || isPast || isOnHiatus;
  const rsvpTooltip = isOnHiatus
    ? "On Hiatus"
    : isPast
    ? "Event is in the past"
    : isBlackedOut
    ? "in my blackout"
    : undefined;

  const handleRsvpChange = async (
    status: "attending" | "probable" | "declined" | "tentative",
  ) => {
    if (!firebaseUser || !gigId || isBlackedOut || isPast || isOnHiatus) return;
    setIsUpdatingRsvp(true);

    try {
      const rsvpRef = doc(db, "gigs", gigId, "rsvps", firebaseUser.uid);
      const payload = GigRsvpSchema.parse({
        gigId,
        uid: firebaseUser.uid,
        displayName:
          profile?.displayName || firebaseUser.displayName || "Musician",
        sectionId: profile?.sectionId || "unassigned",
        status,
        updatedAt: new Date().toISOString(),
      });
      await setDoc(rsvpRef, payload, { merge: true });
      dispatchPortalInteraction("rsvp_update", `RSVP'd ${status} for gig ${gigId}`, { gigId, status });
      toast.success(`RSVP updated: ${status}.`);
    } catch (err) {
      toast.error(
        "Failed to update RSVP: " +
          (err instanceof Error ? err.message : String(err)),
      );
    } finally {
      setIsUpdatingRsvp(false);
    }
  };

  const handleSaveDebrief = async () => {
    if (!profile?.uid || !gigId) return;
    setIsSavingDebrief(true);
    try {
      const debriefPayload: Record<string, unknown> = {
        debrief: debriefDraft.trim(),
        debriefUpdatedAt: new Date().toISOString(),
        debriefUpdatedBy: profile.uid,
        debriefUpdatedByName: profile.displayName || profile.realName || "Musician",
        updatedAt: new Date().toISOString(),
      };
      if (canManage) {
        debriefPayload.isDebriefPublic = isDebriefPublicDraft;
      }
      await setDoc(doc(db, "gigs", gigId), debriefPayload, { merge: true });
      setIsEditingDebrief(false);
      toast.success("Post-gig debrief saved!");
    } catch (err) {
      console.error("Failed to save debrief:", err);
      toast.error("Failed to save debrief: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSavingDebrief(false);
    }
  };

  const handleToggleNavigation = async () => {
    if (!gig) return;
    setIsTogglingNav(true);
    try {
      const current = gig.publicDetails?.showExternalDirections !== false;
      await setDoc(
        doc(db, "gigs", gig.id),
        {
          publicDetails: {
            showExternalDirections: !current,
          },
        },
        { merge: true }
      );
      toast.success("Navigation setting updated.");
    } catch (err) {
      toast.error(
        "Failed to update navigation setting: " +
          (err instanceof Error ? err.message : String(err)),
      );
    } finally {
      setIsTogglingNav(false);
    }
  };

  const attendingCount = rsvps.filter((r) => r.status === "attending").length;
  const probableCount = rsvps.filter((r) => r.status === "probable").length;
  const tentativeCount = rsvps.filter((r) => r.status === "tentative").length;
  const declinedCount = rsvps.filter((r) => r.status === "declined").length;

  const canManage = profile
    ? canManageGigs(profile as User) || canManageSetlists(profile as User)
    : false;

  const hasSetlist = Array.isArray(gig.setlist) && gig.setlist.length > 0;
  const isFlatSetlist =
    hasSetlist && "title" in (gig.setlist![0] as Record<string, unknown>);

  const effectiveSetlistName =
    gig.setlistName ||
    gig.setlistTitle ||
    gig.internalLogistics?.setlistName ||
    gig.internalLogistics?.setlistTitle ||
    stageSetlistInfo?.templateName ||
    stageSetlistInfo?.name ||
    stageSetlistInfo?.title ||
    (!isFlatSetlist &&
    gig.setlist &&
    gig.setlist.length > 0 &&
    typeof gig.setlist[0] === "object" &&
    gig.setlist[0] !== null &&
    "setName" in gig.setlist[0]
      ? (gig.setlist[0] as SetGroup).setName
      : "");

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <PortalBreadcrumb subPage={gig.internalLogistics?.title || gig.publicDetails?.title || "Call Sheet"} />

      {/* Return Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => router.push("/portal")}
          className="text-slate-400 hover:text-white text-xs flex items-center gap-1.5 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Return to Home Base
        </button>
        <div className="flex items-center gap-2">
          {isOnHiatus && <OnHiatusChip size="md" />}
          {isBlackedOut && <InMyBlackoutChip size="md" />}
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded border border-yellow-400/30 bg-yellow-400/10 text-yellow-300">
            Status: {gig.status}
          </span>
        </div>
      </div>

      {/* Headline & RSVP Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-2xl">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            {gig.internalLogistics?.title || gig.publicDetails?.title}
          </h1>
          <p className="text-xs text-slate-400 max-w-xl">
            {gig.internalLogistics?.description ||
              gig.publicDetails?.description}
          </p>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-4 rounded-2xl w-full md:w-auto shrink-0 space-y-2">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span>Your Performance RSVP</span>
              {isOnHiatus && <OnHiatusChip />}
              {isBlackedOut && <InMyBlackoutChip />}
            </span>
            {isUpdatingRsvp && (
              <Loader2 className="w-3 h-3 animate-spin text-yellow-400" />
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={isRsvpDisabled}
              title={rsvpTooltip}
              onClick={() => handleRsvpChange("attending")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed ${
                myRsvp?.status === "attending"
                  ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Check className="w-3.5 h-3.5" /> In
            </button>
            <button
              type="button"
              disabled={isRsvpDisabled}
              title={rsvpTooltip}
              onClick={() => handleRsvpChange("probable")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed ${
                myRsvp?.status === "probable"
                  ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Clock className="w-3.5 h-3.5" /> Probable
            </button>
            <button
              type="button"
              disabled={isRsvpDisabled}
              title={rsvpTooltip}
              onClick={() => handleRsvpChange("tentative")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed ${
                myRsvp?.status === "tentative"
                  ? "bg-yellow-400 text-slate-950 shadow-md shadow-yellow-400/20"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" /> Tentative
            </button>
            <button
              type="button"
              disabled={isRsvpDisabled}
              title={rsvpTooltip}
              onClick={() => handleRsvpChange("declined")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed ${
                myRsvp?.status === "declined"
                  ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <X className="w-3.5 h-3.5" /> Out
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-400">Day of show?</span>
            <Link
              href={`/portal/checkin/${gig.id}`}
              className="text-yellow-400 hover:text-yellow-300 font-bold flex items-center gap-1 transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Roll Call & Check-In →</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Logistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-md">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Clock className="w-4 h-4 text-yellow-400" /> Timeline & Schedule
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div>
              <strong className="text-white">Date:</strong> {gig.date}
            </div>
            <div>
              <strong className="text-white">Call Time:</strong>{" "}
              {gig.internalLogistics?.callTime || "TBD"}
            </div>
            <div>
              <strong className="text-white">Downbeat:</strong>{" "}
              {gig.internalLogistics?.downbeat || "TBD"}
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-md flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 text-yellow-400" /> Location & Load-In
            </div>
            <div className="space-y-1.5 text-xs text-slate-300">
              <div>
                <strong className="text-white">Venue:</strong>{" "}
                {gig.publicDetails?.venue || "TBD"}
              </div>
              <div>
                <strong className="text-white">Address:</strong>{" "}
                {gig.publicDetails?.venueAddress || "TBD"}
              </div>
              <div>
                <strong className="text-white">Unloading:</strong>{" "}
                {gig.internalLogistics?.unloadingAddress || "Front Entrance"}
              </div>
            </div>
          </div>

          {canManageGigs(profile as unknown as User) && (
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                Public 1-Click Navigation:
              </span>
              <button
                type="button"
                disabled={isTogglingNav}
                onClick={handleToggleNavigation}
                title={
                  gig.publicDetails?.showExternalDirections !== false
                    ? "External directions buttons visible on public event map. Click to toggle OFF."
                    : "External directions buttons hidden on public event map. Click to toggle ON."
                }
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition flex items-center gap-1.5 ${
                  gig.publicDetails?.showExternalDirections !== false
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                    : "bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${gig.publicDetails?.showExternalDirections !== false ? "bg-emerald-400" : "bg-slate-500"}`}></span>
                {gig.publicDetails?.showExternalDirections !== false ? "ENABLED" : "DISABLED"}
              </button>
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-md">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-yellow-400" /> Attire & Compensation
            </span>
            {(() => {
              const compType =
                gig.internalLogistics?.compensationType ||
                gig.financials?.compensationType ||
                ((Number(gig.internalLogistics?.compensation) || 0) > 0 ? "individual" : "community");
              if (compType === "community") {
                return (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 text-sky-400 border border-sky-500/20">
                    <Heart className="w-3 h-3" /> Community
                  </span>
                );
              }
              if (compType === "band_fund") {
                return (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <Landmark className="w-3 h-3" /> Band Fund
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <DollarSign className="w-3 h-3" /> Individual Payout
                </span>
              );
            })()}
          </div>

          <div className="space-y-2 text-xs text-slate-300">
            <div>
              <strong className="text-white">Attire:</strong>{" "}
              {gig.internalLogistics?.attire || "Yellows & Black"}
            </div>

            {(() => {
              const compType =
                gig.internalLogistics?.compensationType ||
                gig.financials?.compensationType ||
                ((Number(gig.internalLogistics?.compensation) || 0) > 0 ? "individual" : "community");

              if (compType === "community") {
                return (
                  <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-start gap-2">
                    <Heart className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-sky-300 block">Civic / Community Performance</span>
                      <span className="text-[11px] text-sky-400/90 block">
                        $0 client intake. Band members volunteer their sound and energy for community festivals and causes ($0 musician payout).
                      </span>
                    </div>
                  </div>
                );
              }

              if (compType === "band_fund") {
                const fee = gig.financials?.totalFee || gig.financials?.bandFundCut || 0;
                return (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2">
                    <Landmark className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-300 block">100% to Band Fund</span>
                      <span className="text-[11px] text-amber-400/90 block">
                        {fee > 0 ? `$${fee} performance fee` : "All performance fee proceeds"} go directly to the band treasury to finance instrument repairs, sheet music, sound equipment, and tour travel ($0 individual payout).
                      </span>
                    </div>
                  </div>
                );
              }

              const payout = gig.internalLogistics?.compensation || gig.financials?.fixedPerformerAmount || 0;
              const totalFee = gig.financials?.totalFee || 0;
              return (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-300 block">Individual Musician Payout</span>
                    <span className="text-[11px] text-emerald-400/90 block">
                      ${payout} estimated payout per participating musician{totalFee > 0 ? ` (out of $${totalFee} total event fee)` : ""}.
                    </span>
                  </div>
                </div>
              );
            })()}

            <div>
              <strong className="text-white">Parking:</strong>{" "}
              {gig.internalLogistics?.parkingNotes || "Street parking"}
            </div>
          </div>
        </div>
      </div>

      {/* Descriptions Grid (Internal Notes & Public Description) */}
      {Boolean((gig.internalDescription || gig.internalLogistics?.description) || (gig.publicDescription || gig.publicDetails?.description)) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(gig.internalDescription || gig.internalLogistics?.description) && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2 shadow-md">
              <div className="text-xs font-bold uppercase tracking-wider text-yellow-400 flex items-center gap-2">
                <Lock className="w-4 h-4 text-yellow-400" />
                <span>Internal Description &amp; Logistics Notes</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                {gig.internalDescription || gig.internalLogistics?.description}
              </p>
            </div>
          )}

          {(gig.publicDescription || gig.publicDetails?.description) && (
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 space-y-2 shadow-md">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                <span>Public Description (Shown on Public Website)</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                {gig.publicDescription || gig.publicDetails?.description}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Section Quorum & Attendance Breakdown */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-yellow-400" />
              <span>Section Quorum & Musician Attendance</span>
            </h2>
            <p className="text-xs text-slate-400">
              Real-time headcount grouped by instrument section. Green indicators confirm the section meets minimum performance recommendations.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono shrink-0 flex-wrap">
            <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
              {attendingCount} Confirmed In
            </span>
            {probableCount > 0 && (
              <span className="px-2.5 py-1 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-bold">
                {probableCount} Probable
              </span>
            )}
            <span className="px-2.5 py-1 rounded-xl bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 font-bold">
              {tentativeCount} Tentative
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold">
              {declinedCount} Out
            </span>
          </div>
        </div>

        {/* Section Cards Grid */}
        <div className="space-y-4">
          {(sections.length > 0 ? sections : [{ id: "general", name: "General Roster", order: 1, minRecommended: 1 } as Section]).map((sec) => {
            const sectionRsvps = rsvps.filter((r) => (r.sectionId || "").toLowerCase() === sec.id.toLowerCase());
            const secAttending = sectionRsvps.filter((r) => r.status === "attending").length;
            const secProbable = sectionRsvps.filter((r) => r.status === "probable").length;
            const secAvailable = secAttending + secProbable;
            const minReq = sec.minRecommended || 1;
            const isMet = secAvailable >= minReq;

            return (
              <div 
                key={sec.id}
                className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {sec.name}
                    </span>
                    {sec.leaderName && (
                      <span className="text-[10px] text-slate-500 hidden sm:inline">
                        (Lead: {sec.leaderName})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span 
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                        isMet 
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      }`}
                    >
                      {isMet ? `✓ Quorum Met (${secAvailable}/${minReq} min${secProbable > 0 ? ` incl. ${secProbable} prob.` : ""})` : `Needs ${minReq - secAvailable} more (${secAvailable}/${minReq} min)`}
                    </span>
                  </div>
                </div>

                {sectionRsvps.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {sectionRsvps.map((rsvp) => (
                      <div
                        key={rsvp.uid}
                        className="bg-slate-900 border border-slate-800/90 rounded-xl p-2.5 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 pr-1">
                          <div className="font-bold text-white truncate">
                            {rsvp.displayName}
                          </div>
                          {rsvp.notes ? (
                            <div className="text-[10px] text-slate-400 truncate italic">
                              &ldquo;{rsvp.notes}&rdquo;
                            </div>
                          ) : (
                            <div className="text-[10px] text-slate-500 capitalize">
                              {rsvp.status}
                            </div>
                          )}
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase shrink-0 border ${
                            rsvp.status === "attending"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : rsvp.status === "probable"
                                ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                                : rsvp.status === "tentative"
                                  ? "bg-yellow-400/10 text-yellow-400 border-yellow-400/20"
                                  : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          }`}
                        >
                          {rsvp.status === "attending" ? "In" : rsvp.status === "probable" ? "Probable" : rsvp.status === "tentative" ? "Maybe" : "Out"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic py-1">
                    No section musicians have responded yet.
                  </p>
                )}
              </div>
            );
          })}

          {/* Unassigned / Guest RSVPs */}
          {(() => {
            const knownIds = new Set(sections.map((s) => s.id.toLowerCase()));
            const unassigned = rsvps.filter((r) => !r.sectionId || !knownIds.has(r.sectionId.toLowerCase()));
            if (unassigned.length === 0) return null;

            return (
              <div className="bg-slate-950/50 border border-slate-800/60 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  General / Guest Roster
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {unassigned.map((rsvp) => (
                    <div
                      key={rsvp.uid}
                      className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 pr-1">
                        <div className="font-bold text-white truncate">
                          {rsvp.displayName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {rsvp.notes || rsvp.status}
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase shrink-0 border ${
                          rsvp.status === "attending"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : rsvp.status === "probable"
                              ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                              : rsvp.status === "tentative"
                                ? "bg-yellow-400/10 text-yellow-400 border-yellow-400/20"
                                : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                        }`}
                      >
                        {rsvp.status === "attending" ? "In" : rsvp.status === "probable" ? "Probable" : rsvp.status === "tentative" ? "Maybe" : "Out"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Setlist Section */}
      {hasSetlist ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2 flex-wrap">
              <ListMusic className="w-4 h-4 text-yellow-400 shrink-0" />
              <h2 className="text-sm font-bold text-white">Repertoire Setlist</h2>
              {effectiveSetlistName && (
                <span className="text-xs font-bold text-yellow-300 bg-yellow-400/10 border border-yellow-400/30 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 shrink-0" />
                  {effectiveSetlistName}
                </span>
              )}
              <span className="text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-full font-bold">
                {isFlatSetlist
                  ? `${gig.setlist!.length} Tunes`
                  : `${gig.setlist!.length} Sets`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/portal/checkin/${gig.id}`}
                className="bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Check-In
              </Link>
              <a
                href={`/portal/perform/${gig.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5 text-yellow-400" /> Stage View
              </a>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setIsManagingSetlist(true)}
                  className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                >
                  <ListMusic className="w-3.5 h-3.5" /> Manage Setlist
                </button>
              )}
            </div>
          </div>

          {isFlatSetlist ? (
            <div className="space-y-1.5">
              {(gig.setlist as SetlistTuneItem[]).map((song, i) => (
                <div
                  key={song.id || song.tuneId || i}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-yellow-400 font-mono text-[11px] font-bold w-6">
                      #{i + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{song.title}</span>
                        {song.artist && (
                          <span className="text-slate-500 text-[11px]">
                            ({song.artist})
                          </span>
                        )}
                        {song.transitionType === "direct_segue" && (
                          <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider bg-emerald-950/40 border border-emerald-800/40 px-1.5 py-0.5 rounded">
                            &gt; SEGUE
                          </span>
                        )}
                      </div>
                      {song.notes && (
                        <p className="text-[11px] text-yellow-300/80 italic mt-0.5">
                          Cue: {song.notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {song.tempoBpm && (
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
                        {song.tempoBpm} BPM
                      </span>
                    )}
                    {song.keySignature && (
                      <span className="text-[10px] font-mono font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 px-2 py-0.5 rounded">
                        {song.keySignature}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {(gig.setlist as SetGroup[]).map((group, gIdx) => (
                <div key={group.id || gIdx} className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <span>{group.setName || `Set ${gIdx + 1}`}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      ({group.items?.length || 0} tunes)
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(group.items || []).map((song: SetlistItem, i: number) => (
                      <div
                        key={song.id || i}
                        className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-yellow-400 font-mono text-[11px]">
                            #{i + 1}
                          </span>
                          <span className="font-bold text-white">
                            {song.title}
                          </span>
                          {song.artist && (
                            <span className="text-slate-500 text-[11px]">
                              ({song.artist})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {song.tempoBpm && (
                            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
                              {song.tempoBpm} BPM
                            </span>
                          )}
                          {song.keySignature && (
                            <span className="text-[10px] font-mono bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-slate-400">
                              {song.keySignature}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : canManage ? (
        <div className="bg-slate-900 border border-dashed border-slate-800 hover:border-slate-700 transition rounded-2xl p-6 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-yellow-400/10 text-yellow-400">
              <ListMusic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Repertoire Setlist</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                No setlist has been assigned to this gig yet. Choose an existing reusable setlist or craft a custom order.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsManagingSetlist(true)}
            className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shrink-0 shadow-md shadow-yellow-400/10"
          >
            <Plus className="w-4 h-4" /> Assign or Create Setlist
          </button>
        </div>
      ) : null}

      {/* Post-Gig Debrief & Musician Reflections */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Post-Gig Debrief &amp; Reflections</span>
            </h2>
            <p className="text-xs text-slate-400">
              Share post-performance thoughts, crowd reaction, tune highlights, or gear takeaways.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                gig.isDebriefPublic
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-slate-800 text-slate-400 border-slate-700"
              }`}
            >
              {gig.isDebriefPublic ? "🌐 Public on Website" : "🔒 Internal Only"}
            </span>

            {!isEditingDebrief && (
              <button
                type="button"
                onClick={() => {
                  setDebriefDraft(gig.debrief || "");
                  setIsDebriefPublicDraft(Boolean(gig.isDebriefPublic));
                  setIsEditingDebrief(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 border border-yellow-400/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{gig.debrief ? "Edit Debrief" : "Add Debrief"}</span>
              </button>
            )}
          </div>
        </div>

        {isEditingDebrief ? (
          <div className="space-y-3.5 pt-1">
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <div>
                <span className="text-xs font-semibold text-slate-200 block">
                  Public Website Visibility
                </span>
                <span className="text-[11px] text-slate-400 block">
                  Allow spectators and community supporters to read this reflection on the public gig page.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={isDebriefPublicDraft}
                  onChange={(e) => setIsDebriefPublicDraft(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Debrief &amp; Reflections
              </label>
              <textarea
                rows={4}
                placeholder="What went well? How was the crowd and sound? Notes on specific tunes, logistics, or what to remember for next year..."
                value={debriefDraft}
                onChange={(e) => setDebriefDraft(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-yellow-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSavingDebrief}
                onClick={() => setIsEditingDebrief(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingDebrief}
                onClick={handleSaveDebrief}
                className="px-4 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 shadow disabled:opacity-50 cursor-pointer"
              >
                {isSavingDebrief ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Debrief</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div>
            {gig.debrief ? (
              <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4.5 sm:p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <Quote className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed italic whitespace-pre-wrap font-serif">
                    &ldquo;{gig.debrief}&rdquo;
                  </p>
                </div>
                {gig.debriefUpdatedByName && (
                  <div className="pt-2 border-t border-slate-900 text-[11px] text-slate-500 font-sans flex items-center justify-between">
                    <span>
                      Shared by <strong className="text-slate-400">{gig.debriefUpdatedByName}</strong>
                      {gig.debriefUpdatedAt && ` • ${new Date(gig.debriefUpdatedAt).toLocaleDateString()}`}
                    </span>
                    <span className="text-[10px] text-slate-600 font-mono">
                      {gig.isDebriefPublic ? "Visible to public visitors" : "Band eyes only"}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-950/40 border border-dashed border-slate-800 rounded-2xl p-5 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  No post-gig debrief or reflections logged for this performance yet.
                </p>
                <p className="text-[11px] text-slate-500">
                  Band members can add recap notes, crowd energy highlights, and setlist takeaways anytime.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Gig Discussion Stream */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-md">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-yellow-400" /> Musician Discussion & Gig Notes
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Coordinate carpools, confirm gear/attire, ask questions, or leave notes for bandmates regarding this performance.
          </p>
        </div>
        <CommentsStream
          targetType="gig"
          targetId={gigId}
          targetTitle={gig.internalLogistics?.title || gig.publicDetails?.title || "Gig Discussion"}
        />
      </div>

      {/* Setlist Assignment & Creator Modal */}
      {isManagingSetlist && gig && (
        <GigSetlistAssignmentModal
          gig={gig}
          isOpen={isManagingSetlist}
          onClose={() => setIsManagingSetlist(false)}
          onSaved={() => setIsManagingSetlist(false)}
        />
      )}
    </div>
  );
}

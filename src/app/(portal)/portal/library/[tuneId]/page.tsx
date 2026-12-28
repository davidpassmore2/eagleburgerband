"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  doc,
  onSnapshot,
  setDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { canManageCatalog, isAdmin } from "@/lib/auth/permissions";
import {
  TuneCategory,
  TuneStatus,
  TUNE_CATEGORY_MAP,
  normalizeTuneCategory,
  calculateTuneScore,
  ChartAttachment,
  CatalogSettingsSchema,
  CategoryDriveFolderUrls,
  DEFAULT_CATEGORY_DRIVE_FOLDER_URLS,
} from "@/lib/schema/tune";
import { dispatchPortalInteraction } from "@/lib/metrics/usageTracker";
import { toast } from "@/lib/context/ToastContext";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import CommentsStream from "@/components/portal/CommentsStream";
import StarRating from "@/components/portal/StarRating";
import {
  ArrowLeft,
  Music2,
  Flame,
  BookmarkCheck,
  Wrench,
  CircleDot,
  Archive,
  Star,
  ThumbsUp,
  ThumbsDown,
  Play,
  Pause,
  FolderOpen,
  FileText,
  ExternalLink,
  Loader2,
  AlertCircle,
  MessageSquare,
  Edit3,
  Save,
  X,
} from "lucide-react";

interface SongDetailData {
  id: string;
  title: string;
  artist: string;
  arranger: string;
  keySignature: string;
  tempoBpm: number;
  meter: string;
  category: TuneCategory;
  status: TuneStatus;
  lifecycleStatus?: string;
  driveLink: string;
  parentChartFolderUrl: string;
  audioSampleUrl: string;
  chartContactName: string;
  tags: string[];
  notes: string;
  chartAttachments: ChartAttachment[];
  upvoteUids: string[];
  downvoteUids: string[];
  ratings: Record<string, number>;
  ratingAverage: number;
  ratingCount: number;
  createdAt?: string;
  updatedAt?: string;
}

const CATEGORY_BADGE_STYLES: Record<
  TuneCategory,
  {
    banner: string;
    badge: string;
    heading: string;
  }
> = {
  a_list: {
    banner: "bg-emerald-500/10 border-emerald-500/30",
    badge: "text-emerald-300 bg-emerald-500/15 border-emerald-500/35",
    heading: "text-emerald-300",
  },
  b_list: {
    banner: "bg-sky-500/10 border-sky-500/30",
    badge: "text-sky-300 bg-sky-500/15 border-sky-500/35",
    heading: "text-sky-300",
  },
  in_development: {
    banner: "bg-amber-500/10 border-amber-500/30",
    badge: "text-amber-300 bg-amber-500/15 border-amber-500/35",
    heading: "text-amber-300",
  },
  on_the_bubble: {
    banner: "bg-purple-500/10 border-purple-500/30",
    badge: "text-purple-300 bg-purple-500/15 border-purple-500/35",
    heading: "text-purple-300",
  },
  junk_pile: {
    banner: "bg-slate-900/90 border-slate-700/80",
    badge: "text-slate-300 bg-slate-800 border-slate-700",
    heading: "text-slate-300",
  },
};

function getCategoryIcon(category: TuneCategory, className = "w-4 h-4") {
  switch (category) {
    case "a_list":
      return <Flame className={className} />;
    case "b_list":
      return <BookmarkCheck className={className} />;
    case "in_development":
      return <Wrench className={className} />;
    case "on_the_bubble":
      return <CircleDot className={className} />;
    case "junk_pile":
      return <Archive className={className} />;
  }
}

function getSafeExternalUrl(url?: string): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

export default function SongDetailPage() {
  const params = useParams();
  const tuneId = typeof params?.tuneId === "string" ? decodeURIComponent(params.tuneId) : "";
  const { profile, firebaseUser, loading: authLoading } = useAuth();
  const currentUserId = firebaseUser?.uid || profile?.uid || "";
  const canManage = Boolean(profile && (canManageCatalog(profile) || isAdmin(profile)));

  const [song, setSong] = useState<SongDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Inline Metadata Editor State (Key, Tempo, Time Signature, Tags)
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [editKeySignature, setEditKeySignature] = useState("");
  const [editTempoBpm, setEditTempoBpm] = useState<string>("120");
  const [editMeter, setEditMeter] = useState("4/4");
  const [editTags, setEditTags] = useState("");

  // Catalog-level & category-level parent Google Drive folder URLs
  const [catalogDriveUrl, setCatalogDriveUrl] = useState("");
  const [categoryDriveUrls, setCategoryDriveUrls] = useState<CategoryDriveFolderUrls>({
    ...DEFAULT_CATEGORY_DRIVE_FOLDER_URLS,
  });

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "system_config", "catalog_settings"),
      (snap) => {
        if (snap.exists()) {
          const parsed = CatalogSettingsSchema.safeParse(snap.data());
          if (parsed.success) {
            setCatalogDriveUrl(parsed.data.parentDriveFolderUrl);
            setCategoryDriveUrls(parsed.data.categoryDriveFolderUrls);
          }
        } else {
          setCatalogDriveUrl("");
          setCategoryDriveUrls({ ...DEFAULT_CATEGORY_DRIVE_FOLDER_URLS });
        }
      },
      (err) => console.warn("Catalog settings listener notice:", err)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!tuneId) {
      return;
    }

    const unsub = onSnapshot(
      doc(db, "tunes", tuneId),
      (snap) => {
        if (!snap.exists()) {
          setSong(null);
          setNotFound(true);
          setLoading(false);
          return;
        }
        const raw = snap.data();
        const ratings =
          raw.ratings && typeof raw.ratings === "object"
            ? (raw.ratings as Record<string, number>)
            : {};
        const { average: calcAvg, count: calcCount } = calculateTuneScore(ratings);
        const attachments: ChartAttachment[] = Array.isArray(raw.chartAttachments)
          ? raw.chartAttachments.filter(
              (item): item is ChartAttachment =>
                Boolean(
                  item &&
                    typeof item === "object" &&
                    typeof (item as ChartAttachment).fileUrl === "string" &&
                    typeof (item as ChartAttachment).partName === "string"
                )
            )
          : [];

        setSong({
          id: snap.id,
          title: raw.title || "Untitled Song",
          artist: raw.artist || raw.originalArtist || "",
          arranger: raw.arranger || "",
          keySignature: raw.keySignature || raw.key || "",
          tempoBpm: typeof raw.tempoBpm === "number" ? raw.tempoBpm : 120,
          meter: raw.meter || raw.timeSignature || "4/4",
          category: normalizeTuneCategory(raw.category, raw.status, raw.lifecycleStatus),
          status: (raw.status as TuneStatus) || "active",
          lifecycleStatus: raw.lifecycleStatus,
          driveLink: raw.driveLink || "",
          parentChartFolderUrl: raw.parentChartFolderUrl || "",
          audioSampleUrl: raw.audioSampleUrl || raw.audioReferenceUrl || "",
          chartContactName: raw.chartContactName || "",
          tags: Array.isArray(raw.tags) ? raw.tags : [],
          notes: raw.notes || "",
          chartAttachments: attachments,
          upvoteUids: Array.isArray(raw.upvoteUids)
            ? raw.upvoteUids
            : Array.isArray(raw.upvotes)
            ? raw.upvotes
            : [],
          downvoteUids: Array.isArray(raw.downvoteUids)
            ? raw.downvoteUids
            : Array.isArray(raw.downvotes)
            ? raw.downvotes
            : [],
          ratings,
          ratingAverage:
            typeof raw.ratingAverage === "number" ? raw.ratingAverage : calcAvg,
          ratingCount: typeof raw.ratingCount === "number" ? raw.ratingCount : calcCount,
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        });
        setNotFound(false);
        setLoading(false);
      },
      (err) => {
        console.error("Failed to load song details:", err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [tuneId]);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      audioEl?.pause();
    };
  }, []);

  const handleRateTune = async (stars: number) => {
    if (!song || !currentUserId) {
      toast.error("Please log in to rate songs.");
      return;
    }
    if (stars < 1 || stars > 5) return;

    const currentRatings = { ...(song.ratings || {}) };
    if (currentRatings[currentUserId] === stars) {
      delete currentRatings[currentUserId];
    } else {
      currentRatings[currentUserId] = stars;
    }
    const { average, count } = calculateTuneScore(currentRatings);

    try {
      await setDoc(
        doc(db, "tunes", song.id),
        {
          ratings: currentRatings,
          ratingAverage: average,
          ratingCount: count,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      if (currentRatings[currentUserId]) {
        dispatchPortalInteraction("rate_tune", `Rated "${song.title}" ${stars} stars`, {
          tuneId: song.id,
          tuneTitle: song.title,
          stars,
        });
        toast.success(`Rated "${song.title}" ${stars} star${stars === 1 ? "" : "s"}!`);
      } else {
        toast.success(`Removed your rating for "${song.title}".`);
      }
    } catch (err) {
      console.error("Rating error:", err);
      toast.error("Failed to submit rating.");
    }
  };

  const handleVote = async (voteType: "up" | "down") => {
    if (!song || !currentUserId) {
      toast.error("Please log in to vote on songs.");
      return;
    }

    const tuneRef = doc(db, "tunes", song.id);
    const hasUpvoted = song.upvoteUids.includes(currentUserId);
    const hasDownvoted = song.downvoteUids.includes(currentUserId);

    try {
      if (voteType === "up") {
        if (hasUpvoted) {
          await setDoc(tuneRef, { upvoteUids: arrayRemove(currentUserId) }, { merge: true });
        } else {
          await setDoc(
            tuneRef,
            {
              upvoteUids: arrayUnion(currentUserId),
              downvoteUids: arrayRemove(currentUserId),
            },
            { merge: true }
          );
        }
      } else if (hasDownvoted) {
        await setDoc(tuneRef, { downvoteUids: arrayRemove(currentUserId) }, { merge: true });
      } else {
        await setDoc(
          tuneRef,
          {
            downvoteUids: arrayUnion(currentUserId),
            upvoteUids: arrayRemove(currentUserId),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.error("Voting error:", err);
      toast.error("Failed to record vote.");
    }
  };

  const handleOpenMetaEditor = () => {
    if (!song) return;
    setEditKeySignature(song.keySignature || "");
    setEditTempoBpm(String(song.tempoBpm || 120));
    setEditMeter(song.meter || "4/4");
    setEditTags((song.tags || []).join(", "));
    setIsEditingMeta(true);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!song) return;
    setSavingMeta(true);
    try {
      const parsedBpm = Number(editTempoBpm);
      const safeBpm = Number.isFinite(parsedBpm) && parsedBpm > 0 ? Math.round(parsedBpm) : 120;
      const safeKey = editKeySignature.trim();
      const safeMeter = editMeter.trim() || "4/4";
      const parsedTags = editTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      await setDoc(
        doc(db, "tunes", song.id),
        {
          key: safeKey,
          keySignature: safeKey,
          tempoBpm: safeBpm,
          tempo: `${safeBpm} BPM`,
          meter: safeMeter,
          timeSignature: safeMeter,
          tags: parsedTags,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      toast.success("Song details updated.");
      setIsEditingMeta(false);
    } catch (err) {
      console.error("Failed to update song details:", err);
      toast.error("Failed to update song details.");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleToggleAudio = () => {
    if (!audioRef.current || !song?.audioSampleUrl) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          toast.error("Unable to play audio sample.");
          setIsPlaying(false);
        });
    }
  };

  if (authLoading || (Boolean(tuneId) && loading)) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        Loading song details...
      </div>
    );
  }

  if (!tuneId || notFound || !song) {
    return (
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
        <PortalBreadcrumb className="mb-2" />
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Song Not Found</h1>
          <p className="text-xs text-slate-400">
            This song may have been removed or the link is no longer valid.
          </p>
          <Link
            href="/portal/library"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Song Catalog</span>
          </Link>
        </div>
      </div>
    );
  }

  const catMeta = TUNE_CATEGORY_MAP[song.category];
  const catStyle = CATEGORY_BADGE_STYLES[song.category];
  const parentFolderHref = getSafeExternalUrl(song.parentChartFolderUrl || song.driveLink);
  const categoryFolderHref = getSafeExternalUrl(categoryDriveUrls[song.category]);
  const catalogFolderHref = getSafeExternalUrl(catalogDriveUrl);
  const hasUpvoted = song.upvoteUids.includes(currentUserId);
  const hasDownvoted = song.downvoteUids.includes(currentUserId);
  const userRating = currentUserId ? song.ratings[currentUserId] : undefined;

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PortalBreadcrumb />
        <Link
          href="/portal/library"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-yellow-400 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Song Catalog</span>
        </Link>
      </div>

      {/* Song Header Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs font-bold border px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 ${catStyle.badge}`}
                title={catMeta.description}
              >
                {getCategoryIcon(song.category, "w-3.5 h-3.5")}
                <span>{catMeta.label}</span>
              </span>

              {song.keySignature && (
                <span className="text-[11px] font-mono font-bold text-yellow-400 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
                  {song.keySignature}
                </span>
              )}
              {song.tempoBpm > 0 && (
                <span className="text-[11px] font-mono font-bold text-slate-200 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
                  {song.tempoBpm} BPM
                </span>
              )}
              {song.meter && (
                <span className="text-[11px] font-mono text-slate-300 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
                  {song.meter}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
              <Music2 className="w-7 h-7 text-yellow-400 shrink-0" />
              <span className="break-words">{song.title}</span>
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              {song.artist && (
                <span>
                  Artist: <strong className="text-slate-200">{song.artist}</strong>
                </span>
              )}
              {song.arranger && (
                <span>
                  Arranger: <strong className="text-slate-200">{song.arranger}</strong>
                </span>
              )}
              {song.chartContactName && (
                <span>
                  Chart Lead: <strong className="text-yellow-400">{song.chartContactName}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {canManage && !isEditingMeta && (
              <button
                type="button"
                onClick={handleOpenMetaEditor}
                className="px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 hover:text-yellow-400 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                title="Edit Key, Tempo, Time Signature, and Tags"
              >
                <Edit3 className="w-3.5 h-3.5 text-yellow-400" />
                <span>Edit Details</span>
              </button>
            )}

            {song.audioSampleUrl && (
              <>
                <audio
                  ref={audioRef}
                  src={song.audioSampleUrl}
                  onEnded={() => setIsPlaying(false)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleToggleAudio}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    isPlaying
                      ? "bg-yellow-400 text-slate-950 border-yellow-400"
                      : "bg-slate-950 text-slate-200 border-slate-800 hover:border-yellow-400/50 hover:text-yellow-400"
                  }`}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlaying ? "Pause Sample" : "Play Sample"}</span>
                </button>
              </>
            )}

            <div className="flex items-center gap-1 bg-slate-950 px-2 py-1.5 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => handleVote("up")}
                className={`flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded transition cursor-pointer ${
                  hasUpvoted
                    ? "text-emerald-400 bg-emerald-500/10 font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
                title="Favorite / Vote Up"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>{song.upvoteUids.length}</span>
              </button>
              <button
                type="button"
                onClick={() => handleVote("down")}
                className={`flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded transition cursor-pointer ${
                  hasDownvoted
                    ? "text-rose-400 bg-rose-500/10 font-bold"
                    : "text-slate-400 hover:text-white"
                }`}
                title="Needs Work / Vote Down"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>{song.downvoteUids.length}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inline Editor for Key, Tempo, Time Signature & Tags */}
        {canManage && isEditingMeta && (
          <form
            onSubmit={handleSaveMeta}
            className="bg-slate-950/90 border border-yellow-400/30 rounded-xl p-4 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-yellow-400 uppercase tracking-wider">
                Manage Key, Tempo, Signature &amp; Tags
              </span>
              <button
                type="button"
                onClick={() => setIsEditingMeta(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Cancel editing"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Key Signature
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bb Major"
                  value={editKeySignature}
                  onChange={(e) => setEditKeySignature(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Tempo (BPM)
                </label>
                <input
                  type="number"
                  min={20}
                  max={400}
                  placeholder="120"
                  value={editTempoBpm}
                  onChange={(e) => setEditTempoBpm(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Time Signature
                </label>
                <input
                  type="text"
                  placeholder="e.g. 4/4, 3/4, 6/8"
                  value={editMeter}
                  onChange={(e) => setEditMeter(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                placeholder="Street Beat, Parade, Funk, Crowd Favorite"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
              />
              {editTags.trim() && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {editTags
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .map((tag, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700"
                      >
                        #{tag}
                      </span>
                    ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsEditingMeta(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-yellow-400 hover:bg-yellow-300 text-slate-950 flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
              >
                {savingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Details</span>
              </button>
            </div>
          </form>
        )}

        {/* Category Context Note */}
        <div className={`border rounded-xl p-3 text-xs flex items-start gap-2.5 ${catStyle.banner}`}>
          <div className={`mt-0.5 shrink-0 ${catStyle.heading}`}>
            {getCategoryIcon(song.category, "w-4 h-4")}
          </div>
          <div>
            <span className={`font-bold ${catStyle.heading}`}>{catMeta.label}: </span>
            <span className="text-slate-200">{catMeta.description}</span>
          </div>
        </div>

        {/* Tags & Arrangement Notes */}
        {(song.tags.length > 0 || song.notes) && (
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            {song.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mr-1">
                  Tags:
                </span>
                {song.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-800"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {song.notes && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  Arrangement &amp; Rehearsal Notes
                </div>
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                  {song.notes}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Charts & Google Drive Resources Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-yellow-400" />
              Charts &amp; Google Drive Resources
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Access the parent Google Drive chart folder and individual instrument charts.
            </p>
          </div>
          {canManage && (
            <Link
              href="/portal/library"
              className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition"
            >
              Edit in Song Catalog &rarr;
            </Link>
          )}
        </div>

        {/* Parent Chart Folder */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 shrink-0">
              <FolderOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">Parent Chart Folder (Google Drive)</div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {parentFolderHref || "No parent Google Drive folder linked yet."}
              </p>
            </div>
          </div>

          {parentFolderHref && (
            <a
              href={parentFolderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs transition shrink-0"
            >
              <span>Open in Google Drive</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Category Google Drive Folder (if configured) */}
        {categoryFolderHref && (
          <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300 min-w-0">
              {getCategoryIcon(song.category, "w-3.5 h-3.5 shrink-0 text-yellow-400")}
              <span className="truncate">
                {catMeta.label} Google Drive Folder: <span className="text-slate-400 font-mono">{categoryFolderHref}</span>
              </span>
            </div>
            <a
              href={categoryFolderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400 hover:text-yellow-300 shrink-0"
            >
              <span>Open {catMeta.label} Folder</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Parent Song Catalog Google Drive Folder (if configured) */}
        {catalogFolderHref && (
          <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300 min-w-0">
              <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                Master Song Catalog Drive Folder: <span className="text-slate-400 font-mono">{catalogFolderHref}</span>
              </span>
            </div>
            <a
              href={catalogFolderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400 hover:text-yellow-300 shrink-0"
            >
              <span>Open Catalog Folder</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Individual Charts List */}
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold">
            Individual Part Charts ({song.chartAttachments.length})
          </div>

          {song.chartAttachments.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {song.chartAttachments.map((chart, idx) => {
                const safeHref = getSafeExternalUrl(chart.fileUrl);
                return (
                  <div
                    key={`${chart.sectionId}-${chart.partName}-${idx}`}
                    className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{chart.partName}</div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {chart.sectionId}
                          {chart.key ? ` • ${chart.key}` : ""}
                        </div>
                      </div>
                    </div>
                    {safeHref && (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-yellow-400 hover:text-yellow-300 shrink-0"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-slate-950/40 border border-dashed border-slate-800 rounded-xl p-4 text-xs text-slate-400">
              No individual Google Drive part charts have been linked yet. Use the parent chart folder above when available — individual chart linking will be managed here as charts are added.
            </div>
          )}
        </div>
      </div>

      {/* Member Rating & Score Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Catalog Score
            </span>
          </div>
          <StarRating
            score={song.ratingAverage}
            count={song.ratingCount}
            size="md"
            showCount={true}
            showScoreText={true}
          />
          <p className="text-[11px] text-slate-400">
            {song.ratingCount > 0
              ? `Calculated from ${song.ratingCount} member vote${song.ratingCount === 1 ? "" : "s"}`
              : "No member ratings yet. Be the first to rate!"}
          </p>
        </div>

        {currentUserId && (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col items-start sm:items-end gap-1 shrink-0">
            <span className="text-[11px] font-semibold text-slate-300">
              {userRating ? "Your Rating:" : "Rate This Song (1-5):"}
            </span>
            <StarRating
              score={song.ratingAverage}
              count={song.ratingCount}
              userRating={userRating}
              interactive={true}
              size="md"
              showCount={false}
              showScoreText={false}
              onRate={handleRateTune}
            />
            <span className="text-[10px] text-slate-500 font-mono">
              {userRating ? `Rated ${userRating}★ (click to toggle)` : "Click stars to vote"}
            </span>
          </div>
        )}
      </div>

      {/* Dedicated Song Comments Stream */}
      <section
        id="comments"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl scroll-mt-6"
      >
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <MessageSquare className="w-5 h-5 text-yellow-400" />
          <h2 className="text-base font-bold text-white">Song Discussion &amp; Comments</h2>
        </div>

        <CommentsStream
          targetType="tune"
          targetId={song.id}
          targetTitle={song.title}
        />
      </section>
    </div>
  );
}

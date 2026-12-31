"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  setDoc, 
  deleteDoc, 
  doc, 
  getDocs, 
  arrayUnion, 
  arrayRemove 
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { canManageCatalog, isAdmin } from "@/lib/auth/permissions";
import { buildRepertoireAnalytics, normalizeSongTitle, TuneStat, GigData } from "@/lib/repertoire/analytics";
import {
  TuneStatus,
  TuneCategory,
  TUNE_CATEGORIES,
  TUNE_CATEGORY_MAP,
  normalizeTuneCategory,
  getLegacyStatusForCategory,
  getLegacyLifecycleForCategory,
  calculateTuneScore,
  CatalogSettingsSchema,
  CategoryDriveFolderUrls,
  DEFAULT_CATEGORY_DRIVE_FOLDER_URLS,
} from "@/lib/schema/tune";
import { 
  Music2, 
  Search, 
  Flame, 
  Archive, 
  Sparkles, 
  MessageSquare,
  Plus,
  Trash2,
  Edit3,
  Play,
  Pause,
  ThumbsUp,
  ThumbsDown,
  X,
  Loader2,
  SlidersHorizontal,
  Lightbulb,
  Star,
  Wrench,
  CircleDot,
  BookmarkCheck,
  ExternalLink,
  FolderOpen,
  Save,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import TuneCommentsModal from "@/components/portal/TuneCommentsModal";
import { dispatchPortalInteraction } from "@/lib/metrics/usageTracker";
import StarRating from "@/components/portal/StarRating";
import SheetMusicViewerModal from "@/components/portal/SheetMusicViewerModal";
import { toast } from "@/lib/context/ToastContext";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";

const CATEGORY_STYLES: Record<
  TuneCategory,
  {
    tabActive: string;
    tabInactive: string;
    badge: string;
    banner: string;
    heading: string;
    countPill: string;
  }
> = {
  a_list: {
    tabActive: "bg-emerald-500 text-slate-950 border-emerald-400 font-black",
    tabInactive: "bg-slate-900 text-emerald-400 border-slate-800 hover:border-emerald-500/40 hover:text-emerald-300",
    badge: "text-emerald-300 bg-emerald-500/15 border-emerald-500/35",
    banner: "bg-emerald-500/10 border-emerald-500/30",
    heading: "text-emerald-300",
    countPill: "bg-emerald-500/20 text-emerald-200 border-emerald-500/40",
  },
  b_list: {
    tabActive: "bg-sky-400 text-slate-950 border-sky-300 font-black",
    tabInactive: "bg-slate-900 text-sky-400 border-slate-800 hover:border-sky-400/40 hover:text-sky-300",
    badge: "text-sky-300 bg-sky-500/15 border-sky-500/35",
    banner: "bg-sky-500/10 border-sky-500/30",
    heading: "text-sky-300",
    countPill: "bg-sky-500/20 text-sky-200 border-sky-500/40",
  },
  in_development: {
    tabActive: "bg-amber-400 text-slate-950 border-amber-300 font-black",
    tabInactive: "bg-slate-900 text-amber-400 border-slate-800 hover:border-amber-400/40 hover:text-amber-300",
    badge: "text-amber-300 bg-amber-500/15 border-amber-500/35",
    banner: "bg-amber-500/10 border-amber-500/30",
    heading: "text-amber-300",
    countPill: "bg-amber-500/20 text-amber-200 border-amber-500/40",
  },
  on_the_bubble: {
    tabActive: "bg-purple-500 text-white border-purple-400 font-black",
    tabInactive: "bg-slate-900 text-purple-300 border-slate-800 hover:border-purple-400/40 hover:text-purple-200",
    badge: "text-purple-300 bg-purple-500/15 border-purple-500/35",
    banner: "bg-purple-500/10 border-purple-500/30",
    heading: "text-purple-300",
    countPill: "bg-purple-500/20 text-purple-200 border-purple-500/40",
  },
  junk_pile: {
    tabActive: "bg-slate-700 text-white border-slate-500 font-black",
    tabInactive: "bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600 hover:text-slate-200",
    badge: "text-slate-300 bg-slate-800 border-slate-700",
    banner: "bg-slate-900/90 border-slate-700/80",
    heading: "text-slate-300",
    countPill: "bg-slate-800 text-slate-300 border-slate-700",
  },
};

function getCategoryIcon(category: TuneCategory, className = "w-3.5 h-3.5") {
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

export interface UnifiedTune {
  id: string;
  title: string;
  artist?: string;
  originalArtist?: string;
  arranger?: string;
  keySignature?: string;
  tempoBpm?: number;
  tempo?: string;
  meter?: string;
  timeSignature?: string;
  durationSeconds?: number;
  category: TuneCategory;
  status: TuneStatus;
  lifecycleStatus?: string;
  driveLink?: string;
  parentChartFolderUrl?: string;
  audioSampleUrl?: string;
  audioReferenceUrl?: string;
  chartContactUid?: string;
  chartContactName?: string;
  tags?: string[];
  notes?: string;
  upvoteUids?: string[];
  downvoteUids?: string[];
  ratings?: Record<string, number>;
  ratingAverage?: number;
  ratingCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface MemberOption {
  uid: string;
  displayName: string;
  email: string;
}

export default function UnifiedRepertoireLibraryPage() {
  const { profile, firebaseUser, loading: authLoading } = useAuth();
  const userIsAdmin = Boolean(profile && isAdmin(profile));
  const canManage = Boolean(profile && (canManageCatalog(profile) || userIsAdmin));
  const currentUserId = firebaseUser?.uid || profile?.uid || "";

  // Catalog-level Parent Google Drive Folder & Per-Category Folders
  const [catalogDriveUrl, setCatalogDriveUrl] = useState("");
  const [categoryDriveUrls, setCategoryDriveUrls] = useState<CategoryDriveFolderUrls>({
    ...DEFAULT_CATEGORY_DRIVE_FOLDER_URLS,
  });
  const [isEditingCatalogDrive, setIsEditingCatalogDrive] = useState(false);
  const [catalogDriveDraft, setCatalogDriveDraft] = useState("");
  const [savingCatalogDrive, setSavingCatalogDrive] = useState(false);
  const [editingCategoryDrive, setEditingCategoryDrive] = useState<TuneCategory | null>(null);
  const [categoryDriveDraft, setCategoryDriveDraft] = useState("");
  const [savingCategoryDrive, setSavingCategoryDrive] = useState(false);

  // Collapsible Category Sections State
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const toggleCategoryCollapse = (catId: TuneCategory) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const [tunes, setTunes] = useState<UnifiedTune[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [, setGigs] = useState<GigData[]>([]);
  const [analytics, setAnalytics] = useState<Record<string, TuneStat>>({});
  const [loading, setLoading] = useState(true);

  // Filters & Search (Tag & Sort are scoped per category folder)
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | TuneCategory>("all");
  const [categoryTags, setCategoryTags] = useState<Partial<Record<TuneCategory, string>>>({});
  const [categorySorts, setCategorySorts] = useState<
    Partial<Record<TuneCategory, "title" | "rating" | "ratingCount" | "bpm" | "recent">>
  >({});

  // Comments, Charts & Audio Preview
  const [selectedTuneForComments, setSelectedTuneForComments] = useState<UnifiedTune | null>(null);
  const [selectedTuneForCharts, setSelectedTuneForCharts] = useState<UnifiedTune | null>(null);
  const [playingAudioTuneId, setPlayingAudioTuneId] = useState<string | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Manager Edit & Add Modal State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTune, setEditingTune] = useState<UnifiedTune | null>(null);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [formTitle, setFormTitle] = useState("");
  const [formArtist, setFormArtist] = useState("");
  const [formArranger, setFormArranger] = useState("Eagleburger");
  const [formKeySignature, setFormKeySignature] = useState("Bb Major");
  const [formTempoBpm, setFormTempoBpm] = useState(120);
  const [formMeter, setFormMeter] = useState("4/4");
  const [formCategory, setFormCategory] = useState<TuneCategory>("a_list");
  const [formDriveLink, setFormDriveLink] = useState("");
  const [formParentChartFolderUrl, setFormParentChartFolderUrl] = useState("");
  const [formAudioSampleUrl, setFormAudioSampleUrl] = useState("");
  const [formChartContactUid, setFormChartContactUid] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formNotes, setFormNotes] = useState("");

  // Subscribe to canonical 'tunes' collection
  useEffect(() => {
    const qTunes = query(collection(db, "tunes"), orderBy("title", "asc"));
    const unsubTunes = onSnapshot(
      qTunes,
      (snap) => {
        const list: UnifiedTune[] = [];
        snap.forEach((d) => {
          const raw = d.data();
          const ratings = raw.ratings && typeof raw.ratings === "object" ? (raw.ratings as Record<string, number>) : {};
          const { average: calcAvg, count: calcCount } = calculateTuneScore(ratings);
          const ratingAverage = typeof raw.ratingAverage === "number" ? raw.ratingAverage : calcAvg;
          const ratingCount = typeof raw.ratingCount === "number" ? raw.ratingCount : calcCount;

          list.push({
            id: d.id,
            title: raw.title || "Untitled Tune",
            artist: raw.artist || raw.originalArtist || "",
            originalArtist: raw.originalArtist || raw.artist || "",
            arranger: raw.arranger || "",
            keySignature: raw.keySignature || raw.key || "",
            tempoBpm: typeof raw.tempoBpm === "number" ? raw.tempoBpm : 120,
            tempo: raw.tempo || "",
            meter: raw.meter || raw.timeSignature || "4/4",
            timeSignature: raw.timeSignature || raw.meter || "4/4",
            durationSeconds: raw.durationSeconds || 180,
            category: normalizeTuneCategory(raw.category, raw.status, raw.lifecycleStatus),
            status: (raw.status as TuneStatus) || "active",
            lifecycleStatus: raw.lifecycleStatus || "active_rotation",
            driveLink: raw.driveLink || "",
            parentChartFolderUrl: raw.parentChartFolderUrl || "",
            audioSampleUrl: raw.audioSampleUrl || raw.audioReferenceUrl || "",
            audioReferenceUrl: raw.audioReferenceUrl || raw.audioSampleUrl || "",
            chartContactUid: raw.chartContactUid || "",
            chartContactName: raw.chartContactName || "",
            tags: Array.isArray(raw.tags) ? raw.tags : [],
            notes: raw.notes || "",
            upvoteUids: Array.isArray(raw.upvoteUids) ? raw.upvoteUids : Array.isArray(raw.upvotes) ? raw.upvotes : [],
            downvoteUids: Array.isArray(raw.downvoteUids) ? raw.downvoteUids : Array.isArray(raw.downvotes) ? raw.downvotes : [],
            ratings,
            ratingAverage,
            ratingCount,
            createdAt: raw.createdAt || new Date().toISOString(),
            updatedAt: raw.updatedAt || new Date().toISOString(),
          });
        });
        setTunes(list);
        setLoading(false);
      },
      (err) => {
        console.error("Error loading tunes:", err);
        setLoading(false);
      }
    );

    // Subscribe to gigs for live performance statistics
    const qGigs = query(collection(db, "gigs"), orderBy("date", "desc"));
    const unsubGigs = onSnapshot(
      qGigs,
      (snap) => {
        const list: GigData[] = [];
        snap.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as GigData);
        });
        setGigs(list);
        setAnalytics(buildRepertoireAnalytics(list));
      },
      (err) => console.warn("Notice: gigs listener note:", err)
    );

    // Fetch members roster for chart contact assignment
    const fetchMembers = async () => {
      try {
        const snap = await getDocs(collection(db, "users"));
        const list: MemberOption[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const name = data.displayName || data.name || data.email?.split("@")[0] || "Unnamed Member";
          list.push({
            uid: d.id,
            displayName: name,
            email: data.email || "",
          });
        });
        list.sort((a, b) => a.displayName.localeCompare(b.displayName));
        setMembers(list);
      } catch (err) {
        console.warn("Notice: members fetch note:", err);
      }
    };

    fetchMembers();

    const unsubCatalogSettings = onSnapshot(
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
      (err) => console.warn("Notice: catalog settings listener note:", err)
    );

    return () => {
      unsubTunes();
      unsubGigs();
      unsubCatalogSettings();
    };
  }, []);

  // Audio Playback Handler
  const handleTogglePlayAudio = (tune: UnifiedTune) => {
    if (!tune.audioSampleUrl) return;

    if (playingAudioTuneId === tune.id) {
      audioPlayerRef.current?.pause();
      setPlayingAudioTuneId(null);
      return;
    }

    setPlayingAudioTuneId(tune.id);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.src = tune.audioSampleUrl;
      audioPlayerRef.current.play().catch((err) => {
        toast.error("Audio playback error: " + err.message);
        setPlayingAudioTuneId(null);
      });
    }
  };

  // 1-5 Star Member Rating Handler
  const handleRateTune = async (tuneId: string, stars: number) => {
    if (!currentUserId) {
      toast.error("Please log in to rate songs.");
      return;
    }
    if (stars < 1 || stars > 5) return;

    const tune = tunes.find((t) => t.id === tuneId);
    if (!tune) return;

    const currentRatings = { ...(tune.ratings || {}) };
    const prevVote = currentRatings[currentUserId];

    if (prevVote === stars) {
      // Toggle off / remove vote
      delete currentRatings[currentUserId];
    } else {
      currentRatings[currentUserId] = stars;
    }

    const { average, count } = calculateTuneScore(currentRatings);

    try {
      const tuneRef = doc(db, "tunes", tuneId);
      await setDoc(
        tuneRef,
        {
          ratings: currentRatings,
          ratingAverage: average,
          ratingCount: count,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      if (currentRatings[currentUserId]) {
        dispatchPortalInteraction("rate_tune", `Rated "${tune.title}" ${stars} stars`, { tuneId, tuneTitle: tune.title, stars });
        toast.success(`Rated "${tune.title}" ${stars} star${stars === 1 ? "" : "s"}!`);
      } else {
        dispatchPortalInteraction("remove_tune_rating", `Removed rating for "${tune.title}"`, { tuneId, tuneTitle: tune.title });
        toast.success(`Removed your rating for "${tune.title}".`);
      }
    } catch (err) {
      console.error("Rating error:", err);
      toast.error("Failed to submit rating: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Upvote / Downvote Reactions
  const handleVote = async (tuneId: string, voteType: "up" | "down") => {
    if (!currentUserId) {
      toast.error("Please log in to react to songs.");
      return;
    }

    const tune = tunes.find((t) => t.id === tuneId);
    if (!tune) return;

    const hasUpvoted = (tune.upvoteUids || []).includes(currentUserId);
    const hasDownvoted = (tune.downvoteUids || []).includes(currentUserId);
    const tuneRef = doc(db, "tunes", tuneId);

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
      } else {
        if (hasDownvoted) {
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
      }
      dispatchPortalInteraction("vote_tune", `${voteType === "up" ? "Upvoted" : "Downvoted"} "${tune.title}"`, { tuneId, voteType });
    } catch (err) {
      console.error("Voting error:", err);
    }
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingTune(null);
    setFormTitle("");
    setFormArtist("");
    setFormArranger("Eagleburger");
    setFormKeySignature("Bb Major");
    setFormTempoBpm(120);
    setFormMeter("4/4");
    setFormCategory("a_list");
    setFormDriveLink("");
    setFormParentChartFolderUrl("");
    setFormAudioSampleUrl("");
    setFormChartContactUid("");
    setFormTags("Street Beat, Parade");
    setFormNotes("");
    setIsEditorOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (tune: UnifiedTune) => {
    setEditingTune(tune);
    setFormTitle(tune.title);
    setFormArtist(tune.artist || tune.originalArtist || "");
    setFormArranger(tune.arranger || "");
    setFormKeySignature(tune.keySignature || "Bb Major");
    setFormTempoBpm(tune.tempoBpm || 120);
    setFormMeter(tune.meter || tune.timeSignature || "4/4");
    setFormCategory(tune.category || normalizeTuneCategory(undefined, tune.status, tune.lifecycleStatus));
    setFormDriveLink(tune.driveLink || "");
    setFormParentChartFolderUrl(tune.parentChartFolderUrl || "");
    setFormAudioSampleUrl(tune.audioSampleUrl || tune.audioReferenceUrl || "");
    setFormChartContactUid(tune.chartContactUid || "");
    setFormTags((tune.tags || []).join(", "));
    setFormNotes(tune.notes || "");
    setIsEditorOpen(true);
  };

  // Save Chart (Create or Update)
  const handleSaveTune = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error("Song title is required.");
      return;
    }

    setSaving(true);
    try {
      const contactMember = members.find((m) => m.uid === formChartContactUid);
      const contactName = contactMember ? contactMember.displayName : "";

      const splitTags = formTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const tuneId = editingTune?.id || `song_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const legacyStatus = getLegacyStatusForCategory(formCategory);
      const legacyLifecycle = getLegacyLifecycleForCategory(formCategory);

      const payload = {
        id: tuneId,
        title: formTitle.trim(),
        artist: formArtist.trim(),
        originalArtist: formArtist.trim(),
        arranger: formArranger.trim(),
        key: formKeySignature.trim(),
        keySignature: formKeySignature.trim(),
        tempoBpm: Number(formTempoBpm) || 120,
        tempo: `${formTempoBpm} BPM`,
        meter: formMeter.trim() || "4/4",
        timeSignature: formMeter.trim() || "4/4",
        durationSeconds: editingTune?.durationSeconds || 180,
        category: formCategory,
        status: legacyStatus,
        lifecycleStatus: legacyLifecycle,
        driveLink: formDriveLink.trim(),
        parentChartFolderUrl: formParentChartFolderUrl.trim(),
        audioSampleUrl: formAudioSampleUrl.trim(),
        audioReferenceUrl: formAudioSampleUrl.trim(),
        chartContactUid: formChartContactUid,
        chartContactName: contactName,
        tags: splitTags,
        notes: formNotes.trim(),
        createdAt: editingTune?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // 1. Write to canonical 'tunes' collection
      await setDoc(doc(db, "tunes", tuneId), payload, { merge: true });

      toast.success(`Song "${formTitle.trim()}" saved.`);
      setIsEditorOpen(false);
      setEditingTune(null);
    } catch (err) {
      toast.error("Failed to save song: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  // Save Catalog Parent Google Drive Folder (Admins only)
  const handleSaveCatalogDriveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userIsAdmin) return;
    const trimmed = catalogDriveDraft.trim();
    if (trimmed && !trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
      toast.error("Please enter a valid http:// or https:// Google Drive folder URL.");
      return;
    }

    setSavingCatalogDrive(true);
    try {
      const payload = CatalogSettingsSchema.parse({
        parentDriveFolderUrl: trimmed,
        categoryDriveFolderUrls: categoryDriveUrls,
        updatedAt: new Date().toISOString(),
        updatedByUid: currentUserId,
      });
      await setDoc(doc(db, "system_config", "catalog_settings"), payload, { merge: true });
      toast.success(trimmed ? "Catalog Google Drive folder saved." : "Catalog Google Drive folder cleared.");
      setIsEditingCatalogDrive(false);
    } catch (err) {
      console.error("Failed to save catalog Drive URL:", err);
      toast.error("Failed to save catalog Drive folder URL.");
    } finally {
      setSavingCatalogDrive(false);
    }
  };

  // Save Per-Category Google Drive Folder (Admins only)
  const handleSaveCategoryDriveUrl = async (e: React.FormEvent, category: TuneCategory) => {
    e.preventDefault();
    if (!userIsAdmin) return;
    const trimmed = categoryDriveDraft.trim();
    if (trimmed && !trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
      toast.error("Please enter a valid http:// or https:// Google Drive folder URL.");
      return;
    }

    setSavingCategoryDrive(true);
    try {
      const nextCategoryUrls: CategoryDriveFolderUrls = {
        ...categoryDriveUrls,
        [category]: trimmed,
      };
      const payload = CatalogSettingsSchema.parse({
        parentDriveFolderUrl: catalogDriveUrl,
        categoryDriveFolderUrls: nextCategoryUrls,
        updatedAt: new Date().toISOString(),
        updatedByUid: currentUserId,
      });
      await setDoc(doc(db, "system_config", "catalog_settings"), payload, { merge: true });
      const label = TUNE_CATEGORY_MAP[category].label;
      toast.success(trimmed ? `${label} Google Drive folder saved.` : `${label} Google Drive folder cleared.`);
      setEditingCategoryDrive(null);
    } catch (err) {
      console.error("Failed to save category Drive URL:", err);
      toast.error("Failed to save category Drive folder URL.");
    } finally {
      setSavingCategoryDrive(false);
    }
  };

  // Delete Song
  const handleDeleteTune = async (tuneId: string, title: string) => {
    if (!confirm(`Are you sure you want to permanently delete "${title}" from the song catalog?`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, "tunes", tuneId));
      toast.success(`Song "${title}" deleted.`);
    } catch (err) {
      toast.error("Failed to delete song: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Category Counts (strictly the 5 official categories)
  const categoryCounts = useMemo(() => {
    const counts: Record<TuneCategory, number> = {
      a_list: 0,
      b_list: 0,
      in_development: 0,
      on_the_bubble: 0,
      junk_pile: 0,
    };
    tunes.forEach((t) => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });
    return counts;
  }, [tunes]);

  // Filtered Tunes List
  const filteredTunes = useMemo(() => {
    const q = search.toLowerCase();
    const filtered = tunes.filter((t) => {
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.artist && t.artist.toLowerCase().includes(q)) ||
        (t.arranger && t.arranger.toLowerCase().includes(q)) ||
        (t.notes && t.notes.toLowerCase().includes(q)) ||
        (t.tags && t.tags.some((tag) => tag.toLowerCase().includes(q)));

      if (!matchesSearch) return false;

      // Official Category Filter
      if (categoryFilter !== "all" && t.category !== categoryFilter) {
        return false;
      }

      return true;
    });

    return filtered;
  }, [tunes, search, categoryFilter]);

  // Grouped Tunes by Canonical Category (with per-folder tag filter & sort)
  const groupedTunes = useMemo(() => {
    const categoriesToShow =
      categoryFilter === "all"
        ? TUNE_CATEGORIES
        : TUNE_CATEGORIES.filter((c) => c.id === categoryFilter);

    return categoriesToShow
      .map((meta) => {
        const folderSongs = filteredTunes.filter((t) => t.category === meta.id);
        const tagSet = new Set<string>();
        folderSongs.forEach((t) => (t.tags || []).forEach((tag) => tagSet.add(tag)));
        const folderTags = Array.from(tagSet).sort((a, b) => a.localeCompare(b));
        const activeTag = categoryTags[meta.id] || "all";
        const activeSort = categorySorts[meta.id] || "title";

        const visibleItems = folderSongs
          .filter((t) => activeTag === "all" || (t.tags || []).includes(activeTag))
          .slice()
          .sort((a, b) => {
            if (activeSort === "rating") {
              const diff = (b.ratingAverage || 0) - (a.ratingAverage || 0);
              if (diff !== 0) return diff;
              return (b.ratingCount || 0) - (a.ratingCount || 0);
            }
            if (activeSort === "ratingCount") {
              const diff = (b.ratingCount || 0) - (a.ratingCount || 0);
              if (diff !== 0) return diff;
              return (b.ratingAverage || 0) - (a.ratingAverage || 0);
            }
            if (activeSort === "bpm") {
              return (b.tempoBpm || 0) - (a.tempoBpm || 0);
            }
            if (activeSort === "recent") {
              return (b.updatedAt || "").localeCompare(a.updatedAt || "");
            }
            return a.title.localeCompare(b.title);
          });

        return {
          meta,
          items: visibleItems,
          totalCount: folderSongs.length,
          folderTags,
          activeTag,
          activeSort,
        };
      })
      .filter((group) => categoryFilter !== "all" || group.totalCount > 0);
  }, [filteredTunes, categoryFilter, categoryTags, categorySorts]);

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        Loading Song Catalog & Sheet Music...
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6 pb-20">
      <PortalBreadcrumb className="mb-2" />
      {/* Invisible HTML5 Audio Player */}
      <audio
        ref={audioPlayerRef}
        onEnded={() => setPlayingAudioTuneId(null)}
        className="hidden"
      />

      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-yellow-400 bg-slate-950 px-2.5 py-0.5 rounded border border-slate-800">
              Song Catalog
            </span>
            <span className="text-xs font-mono text-slate-400">
              {tunes.length} Active Songs
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Music2 className="w-7 h-7 text-yellow-400" /> Song Catalog
          </h1>
          <p className="text-xs text-slate-400">
            Official song catalog for the Eagleburger Band. Access sheet music charts, audio reference samples, performance frequencies, and rehearsal arrangements.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-2.5 w-full md:w-auto">
          {/* Search Bar */}
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search songs, artists, tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400 font-semibold"
            />
          </div>

          {/* Browse Song Suggestions — available to all members */}
          <Link
            href="/admin/suggestions?category=tune_request"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-3.5 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition border border-slate-700 hover:border-slate-600 shrink-0"
            title="Browse tune requests and vote on song suggestions"
          >
            <Lightbulb className="w-4 h-4 text-yellow-400" /> View Suggestions
          </Link>

          {/* Suggest a Song — submits to Suggestion Triage & Voting */}
          <Link
            href="/admin/suggestions?category=tune_request&action=new"
            className={`font-bold px-3.5 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shrink-0 ${
              canManage
                ? "bg-slate-900 hover:bg-slate-800 text-yellow-400 border border-yellow-400/40 hover:border-yellow-400/70"
                : "bg-yellow-400 hover:bg-yellow-300 text-slate-950 shadow"
            }`}
            title="Pitch a new song suggestion for leadership triage & member voting"
          >
            <Lightbulb className="w-4 h-4" /> Suggest a Song
          </Link>

          {/* Add New Song — directly adds to the official catalog (Catalog Manager / Admin only) */}
          {canManage && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow shrink-0 cursor-pointer"
              title="Directly add a new song and chart details to the official catalog"
            >
              <Plus className="w-4 h-4" /> Add New Song
            </button>
          )}
        </div>

      </div>

      {/* Master Song Catalog Google Drive Folder Bar */}
      {(catalogDriveUrl || userIsAdmin) && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm">
          {isEditingCatalogDrive && userIsAdmin ? (
            <form onSubmit={handleSaveCatalogDriveUrl} className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <FolderOpen className="w-4 h-4 text-yellow-400" />
                <span className="text-xs font-bold text-white">Catalog Drive Folder URL:</span>
              </div>
              <input
                type="url"
                value={catalogDriveDraft}
                onChange={(e) => setCatalogDriveDraft(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={savingCatalogDrive}
                  className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                >
                  {savingCatalogDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingCatalogDrive(false)}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 shrink-0">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    Parent Song Catalog Google Drive Folder
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {catalogDriveUrl || "No master Google Drive folder URL configured yet."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {catalogDriveUrl && (catalogDriveUrl.startsWith("https://") || catalogDriveUrl.startsWith("http://")) && (
                  <a
                    href={catalogDriveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 text-yellow-400 font-bold text-xs transition"
                  >
                    <span>Open Folder</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {userIsAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogDriveDraft(catalogDriveUrl);
                      setIsEditingCatalogDrive(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-yellow-400 font-bold text-xs transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{catalogDriveUrl ? "Edit Folder" : "Set Folder URL"}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filter Toolbar (Strictly the 5 Official Categories + Separate Tag Filter) */}
      <div className="space-y-2.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Official Song Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border cursor-pointer ${
                categoryFilter === "all"
                  ? "bg-yellow-400 text-slate-950 border-yellow-400 font-black"
                  : "bg-slate-900 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              All ({tunes.length})
            </button>

            {TUNE_CATEGORIES.map((cat) => {
              const style = CATEGORY_STYLES[cat.id];
              const isSelected = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  title={cat.description}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                    isSelected ? style.tabActive : style.tabInactive
                  }`}
                >
                  {getCategoryIcon(cat.id)}
                  <span>{cat.label}</span>
                  <span className="opacity-80 font-mono text-[11px]">
                    ({categoryCounts[cat.id] || 0})
                  </span>
                </button>
              );
            })}
          </div>

        </div>
      </div>

      {/* Songs Grouped Prominently by Official Category */}
      <div className="space-y-8">
        {groupedTunes.map(({ meta, items, totalCount, folderTags, activeTag, activeSort }) => {
          const catStyle = CATEGORY_STYLES[meta.id];
          const catDriveUrl = categoryDriveUrls[meta.id] || "";
          const isEditingThisCatDrive = editingCategoryDrive === meta.id;
          const isSafeCatDriveUrl =
            catDriveUrl.startsWith("https://") || catDriveUrl.startsWith("http://");
          const isCollapsed = Boolean(collapsedCategories[meta.id]);

          return (
            <section key={meta.id} aria-label={meta.label} className="space-y-3">
              {/* Prominent Collapsible Category Header Banner */}
              <div className={`border rounded-2xl p-4 space-y-3 ${catStyle.banner}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleCategoryCollapse(meta.id)}
                    aria-expanded={!isCollapsed}
                    className="flex items-start sm:items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <div className={`p-2 rounded-xl bg-slate-950/70 border shrink-0 ${catStyle.badge}`}>
                      {getCategoryIcon(meta.id, "w-5 h-5")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className={`text-base sm:text-lg font-extrabold uppercase tracking-wide group-hover:underline ${catStyle.heading}`}>
                          {meta.label}
                        </h2>
                        <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${catStyle.countPill}`}>
                          {items.length} {items.length === 1 ? "song" : "songs"}
                        </span>
                        <span className="text-slate-400 group-hover:text-white transition inline-flex items-center">
                          {isCollapsed ? (
                            <ChevronRight className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                        {meta.description}
                      </p>
                    </div>
                  </button>

                  {/* Category Google Drive Folder Controls */}
                  {(isSafeCatDriveUrl || userIsAdmin) && !isEditingThisCatDrive && (
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {isSafeCatDriveUrl && (
                        <a
                          href={catDriveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 border border-slate-700 hover:border-yellow-400/50 text-yellow-400 text-xs font-bold transition"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Drive Folder</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {userIsAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setCategoryDriveDraft(catDriveUrl);
                            setEditingCategoryDrive(meta.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-700 text-slate-200 hover:text-yellow-400 text-xs font-semibold transition cursor-pointer"
                          title={`Set Google Drive folder URL for ${meta.label}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{catDriveUrl ? "Edit Folder" : "Set Folder URL"}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {userIsAdmin && isEditingThisCatDrive && (
                  <form
                    onSubmit={(e) => handleSaveCategoryDriveUrl(e, meta.id)}
                    className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-slate-700/50"
                  >
                    <div className="flex items-center gap-1.5 shrink-0 text-xs font-bold text-slate-200">
                      <FolderOpen className="w-3.5 h-3.5 text-yellow-400" />
                      <span>{meta.label} Drive URL:</span>
                    </div>
                    <input
                      type="url"
                      value={categoryDriveDraft}
                      onChange={(e) => setCategoryDriveDraft(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/..."
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="submit"
                        disabled={savingCategoryDrive}
                        className="px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                      >
                        {savingCategoryDrive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategoryDrive(null)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                {/* Folder-Scoped Tag Filter & Sort Controls */}
                {!isCollapsed && totalCount > 0 && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-700/40">
                    {folderTags.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[11px] text-slate-400 font-medium">Tag:</span>
                        <select
                          aria-label={`Filter ${meta.label} by tag`}
                          value={activeTag}
                          onChange={(e) =>
                            setCategoryTags((prev) => ({
                              ...prev,
                              [meta.id]: e.target.value,
                            }))
                          }
                          className="bg-slate-950/80 border border-slate-700/80 text-slate-200 text-xs rounded-lg px-2.5 py-1 focus:outline-none focus:border-yellow-400 font-semibold"
                        >
                          <option value="all">All Tags</option>
                          {folderTags.map((tag) => (
                            <option key={tag} value={tag}>
                              {tag}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400 font-medium">Sort:</span>
                      <select
                        aria-label={`Sort ${meta.label} songs`}
                        value={activeSort}
                        onChange={(e) =>
                          setCategorySorts((prev) => ({
                            ...prev,
                            [meta.id]: e.target.value as "title" | "rating" | "ratingCount" | "bpm" | "recent",
                          }))
                        }
                        className="bg-slate-950/80 border border-slate-700/80 text-slate-200 text-xs rounded-lg px-2.5 py-1 focus:outline-none focus:border-yellow-400 font-semibold"
                      >
                        <option value="title">Title (A-Z)</option>
                        <option value="rating">★ Highest Rated (1-5 Stars)</option>
                        <option value="ratingCount">Most Rated (Votes)</option>
                        <option value="bpm">Fastest Tempo (BPM)</option>
                        <option value="recent">Recently Updated</option>
                      </select>
                    </div>

                    {activeTag !== "all" && (
                      <button
                        type="button"
                        onClick={() =>
                          setCategoryTags((prev) => ({
                            ...prev,
                            [meta.id]: "all",
                          }))
                        }
                        className="text-[11px] font-bold text-yellow-400 hover:text-yellow-300 cursor-pointer"
                      >
                        Clear tag filter ({items.length}/{totalCount})
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Category Songs List (Collapsible) */}
              {!isCollapsed && (items.length > 0 ? (
                <div className="flex flex-col gap-3 pl-4 sm:pl-6 ml-2 sm:ml-4 border-l-2 border-slate-800/70">
                  {items.map((tune) => {
                    const norm = normalizeSongTitle(tune.title);
                    const stat = analytics[norm];
                    const hasUpvoted = (tune.upvoteUids || []).includes(currentUserId);
                    const hasDownvoted = (tune.downvoteUids || []).includes(currentUserId);
                    const upvoteCount = (tune.upvoteUids || []).length;
                    const downvoteCount = (tune.downvoteUids || []).length;
                    const isPlayingAudio = playingAudioTuneId === tune.id;
                    const tuneCatMeta = TUNE_CATEGORY_MAP[tune.category];
                    const tuneCatStyle = CATEGORY_STYLES[tune.category];

                    return (
                      <div
                        key={tune.id}
                        className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-4 sm:p-4.5 shadow-sm transition group flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          {/* Header Row: Title, Artist, and Prominent Category Badge */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center shrink-0 text-yellow-400 group-hover:scale-105 transition-transform">
                                <Music2 className="w-3.5 h-3.5" />
                              </div>

                              <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                <Link
                                  href={`/portal/library/${tune.id}`}
                                  className="text-sm sm:text-base font-extrabold text-white group-hover:text-yellow-400 hover:underline transition truncate"
                                >
                                  {tune.title}
                                </Link>
                                {tune.artist && (
                                  <span className="text-xs text-slate-400 truncate">
                                    by <strong className="text-slate-300 font-medium">{tune.artist}</strong>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Right Badges: Category & Key Signature */}
                            <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                              <span
                                className={`text-[11px] font-bold border px-2.5 py-0.5 rounded-full flex items-center gap-1 ${tuneCatStyle.badge}`}
                                title={tuneCatMeta.description}
                              >
                                {getCategoryIcon(tune.category, "w-3 h-3")}
                                <span>{tuneCatMeta.label}</span>
                              </span>

                              {/* Key Signature */}
                              {tune.keySignature && (
                                <span className="text-[10px] font-mono font-bold text-yellow-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 shrink-0">
                                  {tune.keySignature}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Musical Specs, Tags, and Notes Line */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400 font-mono">
                            {tune.tempoBpm ? (
                              <span className="bg-slate-950 text-yellow-400/90 font-bold px-2 py-0.5 rounded border border-slate-800 text-[11px]">
                                {tune.tempoBpm} BPM
                              </span>
                            ) : null}
                            {tune.meter && <span className="text-slate-300 font-semibold">{tune.meter}</span>}
                            {tune.arranger && <span>Arr: {tune.arranger}</span>}
                            {tune.chartContactName && (
                              <span className="text-yellow-400/80">Lead: {tune.chartContactName}</span>
                            )}

                            {/* Tags Chips */}
                            {tune.tags && tune.tags.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1">
                                {tune.tags.map((tag, idx) => (
                                  <span
                                    key={idx}
                                    className="text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Notes snippet if present */}
                            {tune.notes && (
                              <span className="text-[11px] text-slate-400 italic bg-slate-950/60 px-2 py-0.5 rounded border border-slate-800/60 max-w-xl truncate">
                                &ldquo;{tune.notes}&rdquo;
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bottom Row: Performance History, Ratings, and Action Controls */}
                        <div className="pt-2.5 border-t border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
                          {/* Left: Performance Frequency & Rating Score */}
                          <div className="flex flex-wrap items-center gap-2.5">
                            {stat ? (
                              <span className="bg-slate-950 text-slate-300 font-mono text-[10px] px-2 py-0.5 rounded border border-slate-800">
                                Played {stat.playCount} {stat.playCount === 1 ? "time" : "times"}
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px] flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-yellow-400/60" /> Not yet logged on a setlist
                              </span>
                            )}

                            {/* 1-5 Star Member Rating & Score */}
                            <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg px-2.5 py-1 flex items-center gap-2">
                              <div className="flex items-center gap-1">
                                <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">Score:</span>
                                <StarRating
                                  score={tune.ratingAverage || 0}
                                  count={tune.ratingCount || 0}
                                  size="sm"
                                  showCount={true}
                                  showScoreText={true}
                                />
                              </div>

                              <div className="w-px h-3 bg-slate-800 mx-0.5" />

                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-slate-400 font-medium">Rate:</span>
                                <StarRating
                                  score={tune.ratingAverage || 0}
                                  count={tune.ratingCount || 0}
                                  userRating={currentUserId && tune.ratings ? tune.ratings[currentUserId] : undefined}
                                  interactive={Boolean(currentUserId)}
                                  size="sm"
                                  showCount={false}
                                  showScoreText={false}
                                  onRate={(stars) => handleRateTune(tune.id, stars)}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Right Action Buttons */}
                          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto flex-wrap">
                            <div className="flex items-center gap-1 bg-slate-950 px-1.5 py-1 rounded-lg border border-slate-800">
                              <button
                                type="button"
                                onClick={() => handleVote(tune.id, "up")}
                                className={`flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded transition ${
                                  hasUpvoted ? "text-emerald-400 bg-emerald-500/10 font-bold" : "text-slate-500 hover:text-slate-300"
                                }`}
                                title="Favorite / Vote Up"
                              >
                                <ThumbsUp className="w-3 h-3" />
                                <span>{upvoteCount}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVote(tune.id, "down")}
                                className={`flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded transition ${
                                  hasDownvoted ? "text-rose-400 bg-rose-500/10 font-bold" : "text-slate-500 hover:text-slate-300"
                                }`}
                                title="Needs Work / Vote Down"
                              >
                                <ThumbsDown className="w-3 h-3" />
                                <span>{downvoteCount}</span>
                              </button>
                            </div>

                            {tune.audioSampleUrl && (
                              <button
                                type="button"
                                onClick={() => handleTogglePlayAudio(tune)}
                                className={`px-2 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition ${
                                  isPlayingAudio
                                    ? "bg-yellow-400 text-slate-950 border-yellow-400"
                                    : "bg-slate-950 text-slate-300 border-slate-800 hover:border-yellow-400/40 hover:text-yellow-400"
                                }`}
                                title={isPlayingAudio ? "Pause Audio Preview" : "Play Audio Reference Sample"}
                              >
                                {isPlayingAudio ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                                <span>Sample</span>
                              </button>
                            )}

                            <Link
                              href={`/portal/library/${tune.id}#comments`}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-950 text-slate-300 hover:text-yellow-400 border border-slate-800 hover:border-yellow-400/40 transition flex items-center gap-1.5 text-xs font-semibold"
                              title="Open song page & rehearsal discussion"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-yellow-400" />
                              <span>Comments</span>
                            </Link>

                            <Link
                              href={`/portal/library/${tune.id}`}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-950 text-slate-200 hover:text-yellow-400 border border-slate-800 hover:border-yellow-400/40 transition flex items-center gap-1.5 text-xs font-semibold"
                              title="Open dedicated song page (charts, Drive folder & discussion)"
                            >
                              <span>Song Page</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>

                            {tune.driveLink && (
                              <button
                                type="button"
                                onClick={() => {
                                  dispatchPortalInteraction("open_charts_modal", tune.title, { tuneId: tune.id });
                                  setSelectedTuneForCharts(tune);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 border border-yellow-400/20 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                                title="View Sheet Music Charts & Reference Audio"
                              >
                                <Music2 className="w-3.5 h-3.5" />
                                <span>Charts</span>
                              </button>
                            )}

                            {canManage && (
                              <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-800">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(tune)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 text-slate-200 hover:text-white border border-slate-800 hover:border-slate-600 hover:bg-slate-800 transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                                  title="Edit Chart Metadata"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTune(tune.id, tune.title)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 text-rose-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/40 hover:bg-rose-500/10 transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                                  title="Delete Chart"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
                  No songs currently in <strong className="text-white">{meta.label}</strong> matching your filters.
                </div>
              ))}
            </section>
          );
        })}
      </div>

      {filteredTunes.length === 0 && categoryFilter === "all" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
          <Music2 className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">No Songs Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            No songs matched your current search and filter settings. Try adjusting your query or resetting filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategoryFilter("all");
              setCategoryTags({});
            }}
            className="text-xs font-bold text-yellow-400 hover:text-yellow-300"
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Tune Rating & Discussion Modal */}
      <TuneCommentsModal
        isOpen={Boolean(selectedTuneForComments)}
        onClose={() => setSelectedTuneForComments(null)}
        tune={
          selectedTuneForComments
            ? tunes.find((t) => t.id === selectedTuneForComments.id) || selectedTuneForComments
            : null
        }
        currentUserId={currentUserId}
        onRate={handleRateTune}
      />

      {/* Sheet Music & Audio Viewer Modal */}
      <SheetMusicViewerModal
        key={selectedTuneForCharts?.id || "empty"}
        isOpen={Boolean(selectedTuneForCharts)}
        onClose={() => setSelectedTuneForCharts(null)}
        tune={
          selectedTuneForCharts
            ? tunes.find((t) => t.id === selectedTuneForCharts.id) || selectedTuneForCharts
            : null
        }
        userSectionId={profile?.sectionId}
      />

      {/* Manager Add / Edit Chart Modal */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3 gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Music2 className="w-5 h-5 text-yellow-400" />
                  {editingTune ? `Edit Song: ${editingTune.title}` : "Add New Song to Catalog"}
                </h2>
                <p className="text-[11px] text-slate-400 mt-1">
                  {editingTune
                    ? "Update official catalog metadata, chart links, and rehearsal notes."
                    : "Adds directly to the official Song Catalog (bypassing the suggestion & voting queue)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTune} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Song Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Iron City Funk"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Artist / Composer</label>
                  <input
                    type="text"
                    placeholder="e.g. Stevie Wonder / Traditional"
                    value={formArtist}
                    onChange={(e) => setFormArtist(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Arranger</label>
                  <input
                    type="text"
                    placeholder="e.g. Eagleburger"
                    value={formArranger}
                    onChange={(e) => setFormArranger(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Key Signature</label>
                  <input
                    type="text"
                    placeholder="e.g. Bb Major"
                    value={formKeySignature}
                    onChange={(e) => setFormKeySignature(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Tempo (BPM)</label>
                  <input
                    type="number"
                    placeholder="120"
                    value={formTempoBpm}
                    onChange={(e) => setFormTempoBpm(Number(e.target.value) || 120)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Meter</label>
                  <input
                    type="text"
                    placeholder="4/4"
                    value={formMeter}
                    onChange={(e) => setFormMeter(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Song Category *</label>
                  <select
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as TuneCategory)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
                  >
                    {TUNE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                    {TUNE_CATEGORY_MAP[formCategory].description}
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Chart Lead Contact</label>
                  <select
                    value={formChartContactUid}
                    onChange={(e) => setFormChartContactUid(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
                  >
                    <option value="">No designated lead</option>
                    {members.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Parent Chart Folder URL (Google Drive)</label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/drive/folders/..."
                    value={formParentChartFolderUrl}
                    onChange={(e) => setFormParentChartFolderUrl(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Google Drive Sheet Music URL</label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/..."
                    value={formDriveLink}
                    onChange={(e) => setFormDriveLink(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Audio Reference Sample URL (MP3/WAV)</label>
                  <input
                    type="url"
                    placeholder="https://example.com/audio/sample.mp3"
                    value={formAudioSampleUrl}
                    onChange={(e) => setFormAudioSampleUrl(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Tags (Comma-Separated)</label>
                  <input
                    type="text"
                    placeholder="Street Beat, Parade, Funk, Crowd Favorite"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Arrangement & Rehearsal Notes</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Percussion cadence enters on pickup. Sousaphone clavinet riff at bar 16."
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingTune ? "Update Chart" : "Save to Catalog"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
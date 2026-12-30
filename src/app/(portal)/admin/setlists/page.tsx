"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { 
  collection, 
  onSnapshot, 
  setDoc, 
  deleteDoc,
  doc, 
  updateDoc 
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import { canManageSetlists, isAdmin } from "@/lib/auth/permissions";
import { User } from "@/lib/schema/user";
import { 
  Setlist, 
  SetlistSchema, 
  SetlistCategory,
  SetlistCategoryConfig,
  SetlistSettingsSchema,
  DEFAULT_SETLIST_CATEGORIES,
  SETLIST_CATEGORY_COLOR_OPTIONS,
  SetlistTuneItem,
  isReusableSetlistTemplate,
  isDuplicateSetlistTitle
} from "@/lib/schema/setlist";
import { TaxonomySettingsSchema, normalizeTagList } from "@/lib/schema/taxonomy";
import { toast } from "@/lib/context/ToastContext";
import UnsavedChangesBar from "@/components/portal/UnsavedChangesBar";
import PortalBreadcrumb from "@/components/portal/PortalBreadcrumb";
import { 
  Music, 
  Plus, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Save, 
  ExternalLink, 
  Calendar, 
  PlaySquare, 
  Loader2, 
  ShieldAlert,
  Search,
  Check,
  Flame,
  Copy,
  FolderPlus,
  Send,
  Layers,
  Clock,
  X,
  SlidersHorizontal,
  Tags,
  Edit3,
} from "lucide-react";

interface SongItem {
  id: string;
  title: string;
  artist?: string;
  keySignature?: string;
  tempoBpm?: number;
  driveLink?: string;
  status?: string;
}

interface GigSummary {
  id: string;
  title: string;
  date: string;
  status?: string;
  venue?: string;
  setlistId?: string;
}

const DEFAULT_COLOR_CLASS = "bg-slate-500/20 text-slate-300 border-slate-500/30";

function generateUniqueId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function SetlistStudioPage() {
  const { profile, loading: authLoading } = useAuth();
  const [gigs, setGigs] = useState<GigSummary[]>([]);
  const [catalog, setCatalog] = useState<SongItem[]>([]);
  const [savedSetlists, setSavedSetlists] = useState<Setlist[]>([]);
  const [activeTab, setActiveTab] = useState<"library" | "gigs">("library");

  // Selection & Active Gig State
  const [selectedGigId, setSelectedGigId] = useState<string>("");
  const [gigSetlistTunes, setGigSetlistTunes] = useState<SetlistTuneItem[]>([]);
  const [savedGigSetlistTunes, setSavedGigSetlistTunes] = useState<SetlistTuneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Dynamic Setlist Categories & Global Taxonomy Tags
  const [setlistCategories, setSetlistCategories] = useState<SetlistCategoryConfig[]>(() => [
    ...DEFAULT_SETLIST_CATEGORIES,
  ]);
  const [managedTags, setManagedTags] = useState<string[]>([]);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryDrafts, setCategoryDrafts] = useState<SetlistCategoryConfig[]>([]);
  const [newCategoryLabel, setNewCategoryLabel] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState<string>(SETLIST_CATEGORY_COLOR_OPTIONS[0].className);
  const [savingCategories, setSavingCategories] = useState(false);

  // Search & Filter
  const [searchLibraryQuery, setSearchLibraryQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("all");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>("all");
  const [searchCatalogQuery, setSearchCatalogQuery] = useState("");

  // Editor Modal State for Reusable Setlists
  const [editingSetlist, setEditingSetlist] = useState<Partial<Setlist> | null>(null);
  const [editingTagsInput, setEditingTagsInput] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  // Assign to Gig Modal State
  const [assigningSetlist, setAssigningSetlist] = useState<Setlist | null>(null);
  const [targetGigIdToAssign, setTargetGigIdToAssign] = useState<string>("");
  const [isAssigning, setIsAssigning] = useState(false);

  const editingTitle = editingSetlist?.name?.trim() || "";
  const editingId = editingSetlist?.id;
  const isDuplicateEditorTitle = useMemo(() => {
    if (!editingTitle) return false;
    return isDuplicateSetlistTitle(editingTitle, savedSetlists, editingId);
  }, [editingTitle, savedSetlists, editingId]);

  const showToast = (msg: string) => {
    toast.success(msg);
  };

  // 1. Fetch available gigs
  useEffect(() => {
    if (authLoading) return;

    const unsubGigs = onSnapshot(
      collection(db, "gigs"),
      (snap) => {
        const gList: GigSummary[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const title = data.internalLogistics?.title || data.publicDetails?.title || data.title || `Gig ${d.id.slice(0, 6)}`;
          const venue = data.publicDetails?.venue || data.venue || "";
          const setlistId = data.internalLogistics?.setlistId || data.setlistId || "";
          gList.push({
            id: d.id,
            title,
            date: data.date || "TBD",
            status: data.status || "confirmed",
            venue,
            setlistId,
          });
        });
        gList.sort((a, b) => b.date.localeCompare(a.date));
        setGigs(gList);
        if (gList.length > 0 && !selectedGigId) {
          setSelectedGigId(gList[0].id);
        }
      },
      (err) => console.error("Error loading gigs:", err)
    );

    // 2. Fetch song catalog
    const unsubSongs = onSnapshot(
      collection(db, "tunes"),
      (snap) => {
        const sList: SongItem[] = [];
        snap.forEach((d) => {
          const data = d.data();
          sList.push({
            id: d.id,
            title: data.title || "Untitled",
            artist: data.artist || "",
            keySignature: data.keySignature || data.key || "Bb",
            tempoBpm: typeof data.tempoBpm === "number" ? data.tempoBpm : 120,
            driveLink: data.driveLink || "",
            status: data.status || "",
          });
        });
        sList.sort((a, b) => a.title.localeCompare(b.title));
        setCatalog(sList);
      },
      (err) => console.error("Error loading tunes:", err)
    );

    // 3. Fetch saved reusable setlists
    const unsubSetlists = onSnapshot(
      collection(db, "setlists"),
      (snap) => {
        const list: Setlist[] = [];
        const seenIds = new Set<string>();
        snap.forEach((d) => {
          const data = d.data();
          // Filter out gig-specific direct snapshots if they are not reusable templates
          if (isReusableSetlistTemplate(d.id, data) && !seenIds.has(d.id)) {
            seenIds.add(d.id);
            const parsed = SetlistSchema.safeParse({ id: d.id, ...data });
            if (parsed.success) {
              list.push(parsed.data);
            } else {
              // Safe fallback
              list.push({
                id: d.id,
                name: data.name || data.title || "Untitled Setlist",
                title: data.title || data.name || "",
                description: data.description || "",
                category: data.category || "parade",
                tunes: Array.isArray(data.tunes) ? data.tunes : Array.isArray(data.items) ? data.items : [],
                items: Array.isArray(data.items) ? data.items : Array.isArray(data.tunes) ? data.tunes : [],
                targetDurationMinutes: data.targetDurationMinutes || 45,
                tags: Array.isArray(data.tags) ? data.tags : [],
                assignedGigIds: Array.isArray(data.assignedGigIds) ? data.assignedGigIds : [],
                usageCount: typeof data.usageCount === "number" ? data.usageCount : 0,
                lastUsedDate: data.lastUsedDate || null,
                isTemplate: true,
                templateId: "",
                templateName: "",
                gigId: "",
                createdByUid: data.createdByUid || "",
                createdByName: data.createdByName || "",
                createdAt: data.createdAt || new Date().toISOString(),
                updatedAt: data.updatedAt || new Date().toISOString(),
              });
            }
          }
        });
        list.sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0) || a.name.localeCompare(b.name));
        setSavedSetlists(list);
        setLoading(false);
      },
      (err) => {
        console.error("Error loading setlists:", err);
        setLoading(false);
      }
    );

    const unsubSetlistSettings = onSnapshot(
      doc(db, "system_config", "setlist_settings"),
      (snap) => {
        if (snap.exists()) {
          const parsed = SetlistSettingsSchema.safeParse(snap.data());
          if (parsed.success && parsed.data.categories.length > 0) {
            setSetlistCategories(parsed.data.categories);
          }
        } else {
          setSetlistCategories([...DEFAULT_SETLIST_CATEGORIES]);
        }
      },
      (err) => console.warn("Setlist settings listener notice:", err)
    );

    const unsubTaxonomy = onSnapshot(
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
      },
      (err) => console.warn("Taxonomy settings listener notice:", err)
    );

    return () => {
      unsubGigs();
      unsubSongs();
      unsubSetlists();
      unsubSetlistSettings();
      unsubTaxonomy();
    };
  }, [authLoading, selectedGigId]);

  // 4. Listen to existing setlist for the selected gig
  useEffect(() => {
    if (!selectedGigId) return;

    const unsubSetlist = onSnapshot(
      doc(db, "setlists", selectedGigId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const rawTunes = Array.isArray(data.tunes) ? data.tunes : Array.isArray(data.items) ? data.items : [];
          setGigSetlistTunes(rawTunes);
          setSavedGigSetlistTunes(rawTunes);
        } else {
          setGigSetlistTunes([]);
          setSavedGigSetlistTunes([]);
        }
      },
      (err) => console.warn("Notice: gig setlist snapshot note:", err)
    );

    return () => unsubSetlist();
  }, [selectedGigId]);

  const userProfile = profile as unknown as User;
  const userIsAdmin = Boolean(userProfile && isAdmin(userProfile));
  const hasAccess = Boolean(userProfile && canManageSetlists(userProfile));

  const categoryMap = useMemo(() => {
    const map = new Map<string, SetlistCategoryConfig>();
    setlistCategories.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [setlistCategories]);

  const availableSetlistTags = useMemo(() => {
    const tags: string[] = [...managedTags];
    savedSetlists.forEach((s) => {
      (s.tags || []).forEach((t) => tags.push(t));
    });
    return normalizeTagList(tags).sort((a, b) => a.localeCompare(b));
  }, [managedTags, savedSetlists]);

  // Metrics for saved setlists
  const metrics = useMemo(() => {
    const totalSetlists = savedSetlists.length;
    const totalDeployments = savedSetlists.reduce((acc, s) => acc + (s.usageCount || s.assignedGigIds?.length || 0), 0);
    const mostReused = savedSetlists.length > 0 ? savedSetlists[0] : null;
    const totalUniqueTunesInSets = new Set(
      savedSetlists.flatMap((s) => (s.tunes || []).map((t) => t.songId || t.title))
    ).size;

    return {
      totalSetlists,
      totalDeployments,
      mostReusedTitle: mostReused?.name || "None Yet",
      mostReusedCount: mostReused?.usageCount || 0,
      totalUniqueTunesInSets,
    };
  }, [savedSetlists]);

  // Filtered reusable setlists
  const filteredSetlists = useMemo(() => {
    const q = searchLibraryQuery.toLowerCase();
    return savedSetlists.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (s.tunes || []).some((t) => t.title.toLowerCase().includes(q));

      const matchesCategory = selectedCategoryFilter === "all" || s.category === selectedCategoryFilter;
      const matchesTag =
        selectedTagFilter === "all" ||
        (s.tags || []).some((t) => t.toLowerCase() === selectedTagFilter.toLowerCase());
      return matchesSearch && matchesCategory && matchesTag;
    });
  }, [savedSetlists, searchLibraryQuery, selectedCategoryFilter, selectedTagFilter]);

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400 gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-yellow-400" />
        Loading Setlist Studio & Reusable Library...
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="p-8 text-rose-400 text-xs font-semibold flex items-center gap-2">
        <ShieldAlert className="w-4 h-4" />
        Setlist Manager, Music Librarian, or Gig Manager privileges required to curate setlists.
      </div>
    );
  }

  // Handle open editor to create new reusable setlist
  const handleOpenCreateSetlist = () => {
    setEditingSetlist({
      id: generateUniqueId("setlist"),
      name: "New Setlist",
      description: "",
      category: setlistCategories[0]?.id || "parade",
      targetDurationMinutes: 45,
      tags: [],
      tunes: [],
      isTemplate: true,
      usageCount: 0,
      assignedGigIds: [],
    });
    setEditingTagsInput("");
    setSearchCatalogQuery("");
    setIsEditorOpen(true);
  };

  // Handle open editor for existing setlist
  const handleOpenEditSetlist = (setlist: Setlist) => {
    setEditingSetlist({ ...setlist });
    setEditingTagsInput((setlist.tags || []).join(", "));
    setSearchCatalogQuery("");
    setIsEditorOpen(true);
  };

  // Handle open Setlist Categories Manager (Admins only)
  const handleOpenCategoryManager = () => {
    setCategoryDrafts(setlistCategories.map((c) => ({ ...c })));
    setNewCategoryLabel("");
    setNewCategoryColor(SETLIST_CATEGORY_COLOR_OPTIONS[0].className);
    setIsCategoryModalOpen(true);
  };

  const handleAddCategoryDraft = () => {
    const label = newCategoryLabel.trim();
    if (!label) return;
    const slug = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || `cat_${Date.now().toString(36)}`;
    if (categoryDrafts.some((c) => c.id === slug || c.label.toLowerCase() === label.toLowerCase())) {
      toast.error(`Category "${label}" already exists.`);
      return;
    }
    setCategoryDrafts([...categoryDrafts, { id: slug, label, color: newCategoryColor }]);
    setNewCategoryLabel("");
  };

  const handleSaveCategories = async () => {
    if (!userIsAdmin) return;
    const cleaned = categoryDrafts
      .map((c) => ({ ...c, label: c.label.trim() }))
      .filter((c) => c.label.length > 0);
    if (cleaned.length === 0) {
      toast.error("At least one setlist category is required.");
      return;
    }
    setSavingCategories(true);
    try {
      const payload = SetlistSettingsSchema.parse({
        categories: cleaned,
        updatedAt: new Date().toISOString(),
        updatedByUid: profile?.uid || "",
      });
      await setDoc(doc(db, "system_config", "setlist_settings"), payload, { merge: true });
      setIsCategoryModalOpen(false);
      showToast("Setlist categories updated.");
    } catch (err) {
      console.error("Failed to save setlist categories:", err);
      toast.error("Failed to save setlist categories.");
    } finally {
      setSavingCategories(false);
    }
  };

  // Handle duplicate setlist
  const handleDuplicateSetlist = async (setlist: Setlist) => {
    try {
      const baseName = (setlist.name || setlist.title || "Setlist").trim();
      let copyName = `${baseName} (Copy)`;
      let counter = 2;
      while (isDuplicateSetlistTitle(copyName, savedSetlists)) {
        copyName = `${baseName} (Copy ${counter})`;
        counter++;
      }
      const newId = generateUniqueId("setlist");
      const duplicateData: Setlist = {
        ...setlist,
        id: newId,
        name: copyName,
        title: copyName,
        assignedGigIds: [],
        usageCount: 0,
        lastUsedDate: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "setlists", newId), duplicateData);
      showToast(`Duplicated "${copyName}" to library!`);
    } catch (err) {
      toast.error("Failed to duplicate: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Handle delete setlist
  const handleDeleteSetlist = async (setlistId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the setlist "${name}" from the reusable library?`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, "setlists", setlistId));
      showToast(`Deleted "${name}"`);
    } catch (err) {
      toast.error("Failed to delete setlist: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Handle save from within Setlist Editor modal
  const handleSaveEditor = async () => {
    if (!editingSetlist?.name?.trim()) {
      toast.error("Please provide a setlist name.");
      return;
    }

    const trimmedTitle = editingSetlist.name.trim();
    if (isDuplicateSetlistTitle(trimmedTitle, savedSetlists, editingSetlist.id)) {
      toast.error(`A setlist named "${trimmedTitle}" already exists in the reusable library. Please choose a unique title.`);
      return;
    }

    setSaving(true);
    try {
      const setlistId = editingSetlist.id || generateUniqueId("setlist");
      const parsedTags = normalizeTagList(editingTagsInput.split(","));
      const payload: Partial<Setlist> = {
        ...editingSetlist,
        id: setlistId,
        name: trimmedTitle,
        title: trimmedTitle,
        tags: parsedTags,
        isTemplate: true,
        createdByUid: editingSetlist.createdByUid || profile?.uid || "",
        createdByName: editingSetlist.createdByName || profile?.displayName || "Setlist Manager",
        updatedAt: new Date().toISOString(),
      };

      await setDoc(doc(db, "setlists", setlistId), payload, { merge: true });
      setIsEditorOpen(false);
      setEditingSetlist(null);
      showToast(`Saved setlist "${payload.name}" to library!`);
    } catch (err) {
      toast.error("Failed to save setlist: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  // Add tune into active editor
  const handleAddTuneToEditor = (song: SongItem) => {
    if (!editingSetlist) return;
    const currentTunes = editingSetlist.tunes || [];
    const newTune: SetlistTuneItem = {
      id: generateUniqueId(song.id),
      songId: song.id,
      tuneId: song.id,
      title: song.title,
      artist: song.artist || "",
      keySignature: song.keySignature || "Bb",
      tempoBpm: song.tempoBpm || 120,
      notes: "",
      customNotes: "",
      driveLink: song.driveLink || "",
      transitionType: "standard_pause",
    };
    setEditingSetlist({
      ...editingSetlist,
      tunes: [...currentTunes, newTune],
    });
  };

  // Remove tune from editor
  const handleRemoveTuneFromEditor = (tuneIdx: number) => {
    if (!editingSetlist?.tunes) return;
    const updated = editingSetlist.tunes.filter((_, idx) => idx !== tuneIdx);
    setEditingSetlist({ ...editingSetlist, tunes: updated });
  };

  // Reorder tune in editor
  const handleMoveTuneInEditor = (index: number, direction: "up" | "down") => {
    if (!editingSetlist?.tunes) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= editingSetlist.tunes.length) return;

    const updated = [...editingSetlist.tunes];
    const item = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = item;
    setEditingSetlist({ ...editingSetlist, tunes: updated });
  };

  // Update note/transition in editor
  const handleUpdateTuneProp = (idx: number, prop: keyof SetlistTuneItem, value: SetlistTuneItem[keyof SetlistTuneItem]) => {
    if (!editingSetlist?.tunes) return;
    const updated = [...editingSetlist.tunes];
    updated[idx] = { ...updated[idx], [prop]: value };
    setEditingSetlist({ ...editingSetlist, tunes: updated });
  };

  // Open Assign to Gig Modal
  const handleOpenAssignModal = (setlist: Setlist) => {
    setAssigningSetlist(setlist);
    setTargetGigIdToAssign(gigs[0]?.id || "");
  };

  // Execute Assign to Gig
  const handleConfirmAssignToGig = async () => {
    if (!assigningSetlist || !targetGigIdToAssign) return;
    setIsAssigning(true);
    try {
      const targetGig = gigs.find((g) => g.id === targetGigIdToAssign);
      const gigTitle = targetGig?.title || `Gig ${targetGigIdToAssign.slice(0, 6)}`;

      // 1. Update the gig document with setlist reference and snapshot
      await updateDoc(doc(db, "gigs", targetGigIdToAssign), {
        "internalLogistics.setlistId": assigningSetlist.id,
        setlistId: assigningSetlist.id,
        setlist: assigningSetlist.tunes,
        updatedAt: new Date().toISOString(),
      });

      // 2. Update gig setlist document for stage view
      await setDoc(doc(db, "setlists", targetGigIdToAssign), {
        gigId: targetGigIdToAssign,
        isTemplate: false,
        templateId: assigningSetlist.id,
        templateName: assigningSetlist.name,
        name: assigningSetlist.name,
        title: assigningSetlist.name,
        tunes: assigningSetlist.tunes,
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      // 3. Update the reusable setlist document usage statistics
      const currentAssigned = assigningSetlist.assignedGigIds || [];
      const updatedAssigned = currentAssigned.includes(targetGigIdToAssign)
        ? currentAssigned
        : [...currentAssigned, targetGigIdToAssign];
      const newUsageCount = (assigningSetlist.usageCount || 0) + 1;

      await updateDoc(doc(db, "setlists", assigningSetlist.id), {
        assignedGigIds: updatedAssigned,
        usageCount: newUsageCount,
        lastUsedDate: targetGig?.date || new Date().toISOString().split("T")[0],
        updatedAt: new Date().toISOString(),
      });

      showToast(`Assigned "${assigningSetlist.name}" to "${gigTitle}"!`);
      setAssigningSetlist(null);
    } catch (err) {
      toast.error("Failed to assign setlist: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsAssigning(false);
    }
  };

  // Load a reusable setlist into the active Gig Setlist tab
  const handleLoadTemplateIntoGig = (templateId: string) => {
    const selectedTemplate = savedSetlists.find((s) => s.id === templateId);
    if (!selectedTemplate) return;
    if (gigSetlistTunes.length > 0 && !confirm(`Replace current gig sequence with "${selectedTemplate.name}"?`)) {
      return;
    }
    setGigSetlistTunes([...selectedTemplate.tunes]);
    showToast(`Loaded "${selectedTemplate.name}" into current gig! Remember to save.`);
  };

  // Save current gig sequence as a new Reusable Setlist
  const handleSaveGigAsReusableSetlist = () => {
    if (gigSetlistTunes.length === 0) {
      toast.error("Add at least one tune to save as a reusable setlist.");
      return;
    }
    const selectedGig = gigs.find((g) => g.id === selectedGigId);
    const suggestedName = selectedGig ? `${selectedGig.title} Sequence` : "New Reusable Setlist";
    setEditingSetlist({
      id: generateUniqueId("setlist"),
      name: suggestedName,
      title: suggestedName,
      description: `Curated for ${selectedGig?.title || "Band performance"}`,
      category: "parade",
      tunes: [...gigSetlistTunes],
      items: [...gigSetlistTunes],
      targetDurationMinutes: 45,
      tags: ["Gig Sequence"],
      assignedGigIds: selectedGigId ? [selectedGigId] : [],
      usageCount: selectedGigId ? 1 : 0,
      lastUsedDate: selectedGig?.date || null,
      isTemplate: true,
      gigId: "",
      createdByUid: profile?.uid || "",
      createdByName: profile?.displayName || "Setlist Manager",
    });
    setSearchCatalogQuery("");
    setIsEditorOpen(true);
  };

  // Save Gig Setlist directly to Firestore
  const handleSaveGigSetlist = async () => {
    if (!selectedGigId) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, "setlists", selectedGigId),
        {
          gigId: selectedGigId,
          isTemplate: false,
          tunes: gigSetlistTunes,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      await updateDoc(doc(db, "gigs", selectedGigId), {
        setlist: gigSetlistTunes,
        updatedAt: new Date().toISOString(),
      });

      setSavedGigSetlistTunes(gigSetlistTunes);
      setSavedSuccess(true);
      showToast("Saved setlist directly to gig call sheet and stage view!");
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      toast.error("Failed to save gig setlist: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardGigSetlist = () => {
    setGigSetlistTunes(savedGigSetlistTunes);
    toast.info("Reverted unsaved sequence changes.");
  };

  const isGigDirty = activeTab === "gigs" && Boolean(selectedGigId) && JSON.stringify(gigSetlistTunes) !== JSON.stringify(savedGigSetlistTunes);

  const selectedGig = gigs.find((g) => g.id === selectedGigId);

  return (
    <div className={`p-4 sm:p-6 max-w-7xl mx-auto space-y-6 ${isGigDirty ? "pb-24" : ""}`}>
      <PortalBreadcrumb className="mb-2" />
      {/* Header */}
      <div 
        style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
        className="border rounded-3xl p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xl"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span 
              style={{ backgroundColor: "var(--ebb-primary)", color: "#0f172a" }}
              className="text-xs font-mono font-black uppercase tracking-wider px-2.5 py-0.5 rounded shadow-sm"
            >
              Setlist Manager Studio
            </span>
            <span className="text-xs font-mono text-slate-400">
              Reusable Repertoire Sequencing
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Setlist Studio & Library</h1>
          <p className="text-xs text-slate-400">
            Curate reusable performance setlists, select charts from the catalog, assign sequences across gigs, and monitor setlist circulation.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleOpenCreateSetlist}
            style={{ backgroundColor: "var(--ebb-primary)", color: "#0f172a" }}
            className="font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow hover:brightness-110 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Create Reusable Setlist</span>
          </button>
        </div>
      </div>

      {/* 4-KPI Analytics Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div 
          style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
          className="border rounded-2xl p-4 shadow-md flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Reusable Setlists</div>
            <div className="text-xl font-black text-white">{metrics.totalSetlists}</div>
          </div>
        </div>

        <div 
          style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
          className="border rounded-2xl p-4 shadow-md flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 flex items-center justify-center shrink-0">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Gig Deployments</div>
            <div className="text-xl font-black text-emerald-400">{metrics.totalDeployments}</div>
          </div>
        </div>

        <div 
          style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
          className="border rounded-2xl p-4 shadow-md flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-purple-400/10 text-purple-400 border border-purple-400/20 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-400 font-medium">Top Reused Setlist</div>
            <div className="text-sm font-black text-white truncate" title={metrics.mostReusedTitle}>
              {metrics.mostReusedTitle}
            </div>
            <div className="text-[10px] text-purple-400 font-mono">
              Used {metrics.mostReusedCount} time{metrics.mostReusedCount === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        <div 
          style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
          className="border rounded-2xl p-4 shadow-md flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-400/10 text-sky-400 border border-sky-400/20 flex items-center justify-center shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-medium">Charts in Circulation</div>
            <div className="text-xl font-black text-sky-400">{metrics.totalUniqueTunesInSets}</div>
          </div>
        </div>
      </div>

      {/* Main View Switcher Tabs */}
      <div 
        style={{ borderColor: "var(--ebb-border)" }}
        className="flex items-center gap-2 border-b pb-2"
      >
        <button
          type="button"
          onClick={() => setActiveTab("library")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === "library"
              ? "bg-yellow-400 text-slate-950 shadow-sm"
              : "text-slate-400 hover:text-white hover:bg-slate-800/40"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Reusable Setlist Library ({savedSetlists.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("gigs")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeTab === "gigs"
              ? "bg-yellow-400 text-slate-950 shadow-sm"
              : "text-slate-400 hover:text-white hover:bg-slate-800/40"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Gig-Specific Sequences ({gigs.length})</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: REUSABLE SETLIST LIBRARY
          ========================================================================= */}
      {activeTab === "library" && (
        <div className="space-y-4">
          {/* Controls & Filter Bar */}
          <div 
            style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
            className="border rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-md"
          >
            {/* Search */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search setlists, tunes, or tags..."
                value={searchLibraryQuery}
                onChange={(e) => setSearchLibraryQuery(e.target.value)}
                style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                className="w-full border rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400 font-medium"
              />
            </div>

            {/* Category Filter Pills & Tag Filter */}
            <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto">
              <button
                type="button"
                onClick={() => setSelectedCategoryFilter("all")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  selectedCategoryFilter === "all"
                    ? "bg-yellow-400 text-slate-950"
                    : "text-slate-400 hover:text-white bg-slate-800/50"
                }`}
              >
                All Categories
              </button>
              {setlistCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    selectedCategoryFilter === cat.id
                      ? "bg-yellow-400 text-slate-950"
                      : "text-slate-400 hover:text-white bg-slate-800/50"
                  }`}
                >
                  {cat.label}
                </button>
              ))}

              {availableSetlistTags.length > 0 && (
                <div className="flex items-center gap-1.5 pl-2 ml-1 border-l border-slate-800">
                  <Tags className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    aria-label="Filter setlists by tag"
                    value={selectedTagFilter}
                    onChange={(e) => setSelectedTagFilter(e.target.value)}
                    style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                    className="border rounded-lg px-2 py-1 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-yellow-400 cursor-pointer"
                  >
                    <option value="all">All Tags</option>
                    {availableSetlistTags.map((tag) => (
                      <option key={tag} value={tag}>
                        #{tag}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {userIsAdmin && (
                <button
                  type="button"
                  onClick={handleOpenCategoryManager}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-yellow-400 bg-yellow-400/10 hover:bg-yellow-400/20 border border-yellow-400/30 transition cursor-pointer ml-1"
                  title="Add, rename, or remove setlist categories"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit Categories</span>
                </button>
              )}
            </div>
          </div>

          {/* Setlist Cards Grid */}
          {filteredSetlists.length === 0 ? (
            <div 
              style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
              className="border rounded-3xl p-12 text-center space-y-3"
            >
              <Music className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="text-base font-bold text-white">No reusable setlists found</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                No setlists match your search or filter. Create a new reusable setlist or clear your search parameters.
              </p>
              <button
                type="button"
                onClick={handleOpenCreateSetlist}
                className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs transition inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Create First Setlist
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSetlists.map((setlist) => {
                const tunes = setlist.tunes || [];
                const catMeta = categoryMap.get(setlist.category) || {
                  id: setlist.category || "custom",
                  label: setlist.category || "Uncategorized",
                  color: DEFAULT_COLOR_CLASS,
                };
                const isFrequent = (setlist.usageCount || 0) >= 2;

                return (
                  <div
                    key={setlist.id}
                    style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
                    className="border rounded-2xl p-5 shadow-lg flex flex-col justify-between space-y-4 hover:border-slate-600 transition"
                  >
                    <div className="space-y-3">
                      {/* Top Badges & Title */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${catMeta.color}`}>
                              {catMeta.label}
                            </span>
                            {isFrequent && (
                              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Flame className="w-3 h-3 text-amber-400" />
                                Reused {setlist.usageCount}x
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              ~{setlist.targetDurationMinutes || 45} min
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-white leading-tight">
                            {setlist.name}
                          </h3>
                        </div>

                        {/* Usage Pill */}
                        <div className="text-right shrink-0">
                          <span className="text-xs font-mono font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/20 px-2.5 py-1 rounded-lg">
                            {tunes.length} Chart{tunes.length === 1 ? "" : "s"}
                          </span>
                        </div>
                      </div>

                      {setlist.description && (
                        <p className="text-xs text-slate-400 line-clamp-2">
                          {setlist.description}
                        </p>
                      )}

                      {setlist.tags && setlist.tags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {setlist.tags.map((tag, idx) => (
                            <span
                              key={`${tag}-${idx}`}
                              className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-800"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Tune Sequence Chips Preview */}
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider font-semibold">
                          Tune Lineup:
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                          {tunes.map((t, idx) => (
                            <span
                              key={t.id || idx}
                              style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                              className="text-[11px] px-2 py-0.5 rounded-md border text-slate-200 flex items-center gap-1 font-medium"
                            >
                              <span className="text-[9px] text-yellow-400 font-mono">{idx + 1}.</span>
                              <span className="truncate max-w-[130px]">{t.title}</span>
                              {t.keySignature && (
                                <span className="text-[9px] text-slate-400 font-mono">({t.keySignature})</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Assigned Gigs History */}
                      {setlist.assignedGigIds && setlist.assignedGigIds.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/60 text-[11px]">
                          <span className="text-slate-400 font-medium">Assigned to: </span>
                          <span className="text-slate-300 font-mono">
                            {setlist.assignedGigIds.map((id) => {
                              const g = gigs.find((gig) => gig.id === id);
                              return g?.title || id;
                            }).slice(0, 3).join(", ")}
                            {setlist.assignedGigIds.length > 3 && ` +${setlist.assignedGigIds.length - 3} more`}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Bar */}
                    <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(setlist)}
                          className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition shadow cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Assign to Gig</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditSetlist(setlist)}
                          className="bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition border border-slate-700 cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-yellow-400" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicateSetlist(setlist)}
                          title="Duplicate this setlist"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-700 transition cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSetlist(setlist.id, setlist.name)}
                          title="Delete setlist"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 bg-slate-800/60 hover:bg-slate-700 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: GIG-SPECIFIC SEQUENCES & ACTIVE CALL SHEET DISPATCH
          ========================================================================= */}
      {activeTab === "gigs" && (
        <div className="space-y-4">
          {/* Gig Selector Toolbar */}
          <div 
            style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
            className="border rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-md"
          >
            <div className="flex items-center gap-3 w-full md:w-auto">
              <label htmlFor="gig-selector" className="text-xs font-bold text-slate-300 uppercase tracking-wider shrink-0">
                Active Gig:
              </label>
              <select
                id="gig-selector"
                value={selectedGigId}
                onChange={(e) => setSelectedGigId(e.target.value)}
                style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                className="w-full md:w-80 border rounded-xl px-3 py-1.5 text-xs text-white font-semibold focus:outline-none focus:border-yellow-400"
              >
                {gigs.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.date} — {g.title} {g.venue ? `(${g.venue})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
              {/* Template quick loader */}
              <div className="flex items-center gap-1.5">
                <select
                  id="template-quick-loader"
                  onChange={(e) => {
                    if (e.target.value) {
                      handleLoadTemplateIntoGig(e.target.value);
                      e.target.value = "";
                    }
                  }}
                  defaultValue=""
                  style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                  className="border rounded-xl px-3 py-1.5 text-xs text-yellow-400 font-semibold focus:outline-none cursor-pointer"
                >
                  <option value="" disabled>Load from Reusable Setlist...</option>
                  {savedSetlists.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.tunes?.length || 0} charts)
                    </option>
                  ))}
                </select>
              </div>

              {selectedGigId && (
                <Link
                  href={`/portal/perform/${selectedGigId}`}
                  target="_blank"
                  className="bg-slate-900 hover:bg-slate-800 text-yellow-400 border border-yellow-400/40 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition shadow"
                >
                  <PlaySquare className="w-3.5 h-3.5" />
                  <span>Stage Mode</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </Link>
              )}

              <button
                type="button"
                onClick={handleSaveGigAsReusableSetlist}
                className="bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 transition border border-slate-700 cursor-pointer"
                title="Save this gig sequence into the library so other gigs can reuse it"
              >
                <FolderPlus className="w-3.5 h-3.5 text-yellow-400" />
                <span>Save as Reusable</span>
              </button>

              <button
                type="button"
                disabled={saving || !isGigDirty}
                onClick={handleSaveGigSetlist}
                className={`font-bold px-4 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition shadow cursor-pointer ${
                  isGigDirty
                    ? "bg-yellow-400 hover:bg-yellow-300 text-slate-950"
                    : "bg-slate-800 text-slate-500 cursor-not-allowed opacity-60"
                }`}
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savedSuccess ? "Saved!" : isGigDirty ? "Save Gig Setlist" : "Saved"}</span>
              </button>
            </div>
          </div>

          {/* Gig Sequence Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Active Gig Setlist Sequence (7 cols) */}
            <div 
              style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
              className="lg:col-span-7 border rounded-3xl p-5 shadow-xl flex flex-col space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-yellow-400" />
                  <h2 className="text-base font-bold text-white">Gig Setlist Sequence</h2>
                  <span className="text-xs font-mono text-slate-400">
                    ({gigSetlistTunes.length} chart{gigSetlistTunes.length === 1 ? "" : "s"})
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  {selectedGig?.date}
                </div>
              </div>

              {gigSetlistTunes.length === 0 ? (
                <div className="text-center py-12 space-y-2 border border-dashed border-slate-800 rounded-2xl">
                  <p className="text-xs text-slate-400">No tunes scheduled for this gig yet.</p>
                  <p className="text-[11px] text-slate-500">
                    Pick a chart from the library on the right or select a Reusable Setlist above to populate.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1 [scrollbar-width:thin]">
                  {gigSetlistTunes.map((item, index) => (
                    <div
                      key={item.id || index}
                      style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                      className="border rounded-2xl p-3 flex items-center justify-between gap-3 group hover:border-slate-600 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-black/40 text-yellow-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                          {index + 1}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-white truncate">{item.title}</span>
                            {item.keySignature && (
                              <span className="text-[10px] font-mono text-yellow-400 bg-black/30 px-1.5 py-0.2 rounded border border-white/5">
                                {item.keySignature}
                              </span>
                            )}
                            {item.tempoBpm && (
                              <span className="text-[10px] font-mono text-slate-400">
                                {item.tempoBpm} BPM
                              </span>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              Note: {item.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => {
                            const updated = [...gigSetlistTunes];
                            const temp = updated[index];
                            updated[index] = updated[index - 1];
                            updated[index - 1] = temp;
                            setGigSetlistTunes(updated);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-20 transition"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === gigSetlistTunes.length - 1}
                          onClick={() => {
                            const updated = [...gigSetlistTunes];
                            const temp = updated[index];
                            updated[index] = updated[index + 1];
                            updated[index + 1] = temp;
                            setGigSetlistTunes(updated);
                          }}
                          className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-20 transition"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setGigSetlistTunes(gigSetlistTunes.filter((_, i) => i !== index))}
                          className="p-1 rounded text-slate-400 hover:text-rose-400 transition ml-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Master Song Catalog Picker (5 cols) */}
            <div 
              style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
              className="lg:col-span-5 border rounded-3xl p-5 shadow-xl flex flex-col space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-yellow-400" />
                  <h3 className="text-sm font-bold text-white">Add Charts to Gig</h3>
                </div>
                <span className="text-xs font-mono text-slate-400">{catalog.length} available</span>
              </div>

              <input
                type="text"
                placeholder="Search catalog..."
                value={searchCatalogQuery}
                onChange={(e) => setSearchCatalogQuery(e.target.value)}
                style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                className="w-full border rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400 font-medium"
              />

              <div className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1 [scrollbar-width:thin]">
                {catalog
                  .filter((c) =>
                    c.title.toLowerCase().includes(searchCatalogQuery.toLowerCase()) ||
                    (c.artist || "").toLowerCase().includes(searchCatalogQuery.toLowerCase())
                  )
                  .map((song) => (
                    <div
                      key={song.id}
                      style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                      className="border rounded-xl p-2.5 flex items-center justify-between gap-2 hover:border-slate-600 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{song.title}</div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                          <span>Key: {song.keySignature || "Bb"}</span>
                          <span>{song.tempoBpm || 120} BPM</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const newTune: SetlistTuneItem = {
                            id: generateUniqueId(song.id),
                            songId: song.id,
                            tuneId: song.id,
                            title: song.title,
                            artist: song.artist || "",
                            keySignature: song.keySignature || "Bb",
                            tempoBpm: song.tempoBpm || 120,
                            notes: "",
                            customNotes: "",
                            driveLink: song.driveLink || "",
                            transitionType: "standard_pause",
                          };
                          setGigSetlistTunes([...gigSetlistTunes, newTune]);
                        }}
                        className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-2 py-1 rounded-lg text-xs flex items-center gap-1 transition shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: REUSABLE SETLIST EDITOR (CREATE / EDIT)
          ========================================================================= */}
      {isEditorOpen && editingSetlist && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div 
            style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
            className="border rounded-3xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            {/* Modal Header */}
            <div 
              style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
              className="p-5 border-b flex items-center justify-between gap-4 shrink-0"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-yellow-400/20 text-yellow-400 flex items-center justify-center font-bold">
                  <Music className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">
                    {editingSetlist.name ? `Curate: ${editingSetlist.name}` : "Create Reusable Setlist"}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Select tunes from the catalog, sequence order, and save to the ensemble library.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveEditor}
                  disabled={saving || isDuplicateEditorTitle || !editingSetlist.name?.trim()}
                  className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow disabled:opacity-50 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save to Library</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body: Dual Column */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
              {/* Left Column: Setlist Metadata & Sequence (7 cols) */}
              <div className="lg:col-span-7 flex flex-col h-full overflow-hidden p-5 space-y-4">
                {/* Meta Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                      Setlist Title
                    </label>
                    <input
                      type="text"
                      value={editingSetlist.name || ""}
                      onChange={(e) => setEditingSetlist({ ...editingSetlist, name: e.target.value })}
                      placeholder="e.g. Bloomfield Parade Opener"
                      style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                      className={`w-full border rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:outline-none ${
                        isDuplicateEditorTitle ? "border-rose-500 focus:border-rose-400" : "focus:border-yellow-400"
                      }`}
                    />
                    {isDuplicateEditorTitle && (
                      <p className="text-[11px] text-rose-400 font-semibold mt-1">
                        A setlist with this title already exists in the reusable library. Please choose a unique title.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                      Category
                    </label>
                    <select
                      value={editingSetlist.category || setlistCategories[0]?.id || "parade"}
                      onChange={(e) => setEditingSetlist({ ...editingSetlist, category: e.target.value as SetlistCategory })}
                      style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                      className="w-full border rounded-xl px-3 py-1.5 text-xs text-white font-semibold focus:outline-none"
                    >
                      {setlistCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                      Description / Vibe
                    </label>
                    <input
                      type="text"
                      value={editingSetlist.description || ""}
                      onChange={(e) => setEditingSetlist({ ...editingSetlist, description: e.target.value })}
                      placeholder="Audience profile, venue notes, or gig type..."
                      style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                      className="w-full border rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-yellow-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                      Target Duration (Min)
                    </label>
                    <input
                      type="number"
                      value={editingSetlist.targetDurationMinutes || 45}
                      onChange={(e) => setEditingSetlist({ ...editingSetlist, targetDurationMinutes: Number(e.target.value) || 45 })}
                      style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                      className="w-full border rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>
                </div>

                {/* Setlist Tags Input */}
                <div className="space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1">
                      <Tags className="w-3 h-3 text-yellow-400" />
                      <span>Tags (comma-separated)</span>
                    </label>
                    {userIsAdmin && (
                      <Link
                        href="/admin/taxonomy"
                        className="text-[10px] font-bold text-yellow-400 hover:underline"
                      >
                        Manage Global Tags &rarr;
                      </Link>
                    )}
                  </div>
                  <input
                    type="text"
                    value={editingTagsInput}
                    onChange={(e) => setEditingTagsInput(e.target.value)}
                    placeholder="High Energy, Outdoor, Holiday, Short Set..."
                    style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                    className="w-full border rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                  />
                  {managedTags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] text-slate-500 mr-1">Quick add:</span>
                      {managedTags.slice(0, 12).map((tag) => {
                        const currentList = normalizeTagList(editingTagsInput.split(","));
                        const isActive = currentList.some((t) => t.toLowerCase() === tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              if (isActive) {
                                setEditingTagsInput(
                                  currentList.filter((t) => t.toLowerCase() !== tag.toLowerCase()).join(", ")
                                );
                              } else {
                                setEditingTagsInput([...currentList, tag].join(", "));
                              }
                            }}
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border transition cursor-pointer ${
                              isActive
                                ? "bg-yellow-400/20 text-yellow-300 border-yellow-400/40 font-bold"
                                : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
                            }`}
                          >
                            #{tag}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Tunes Sequence Header */}
                <div className="flex items-center justify-between border-t border-slate-800 pt-3 shrink-0">
                  <span className="text-xs font-bold text-slate-300">
                    Sequence Order ({(editingSetlist.tunes || []).length} tunes)
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Drag/reorder using arrows
                  </span>
                </div>

                {/* Sequence List */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 [scrollbar-width:thin]">
                  {(editingSetlist.tunes || []).length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl text-xs text-slate-400">
                      No charts added yet. Search and click &quot;+ Add&quot; on the catalog panel on the right.
                    </div>
                  ) : (
                    (editingSetlist.tunes || []).map((tune, idx) => (
                      <div
                        key={tune.id || idx}
                        style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                        className="border rounded-2xl p-3 space-y-2 hover:border-slate-600 transition"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-black/40 text-yellow-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold text-white truncate">{tune.title}</span>
                            <span className="text-[10px] font-mono text-yellow-400 bg-black/30 px-1.5 py-0.2 rounded border border-white/5">
                              {tune.keySignature}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {tune.tempoBpm} BPM
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveTuneInEditor(idx, "up")}
                              className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-20 transition"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === (editingSetlist.tunes || []).length - 1}
                              onClick={() => handleMoveTuneInEditor(idx, "down")}
                              className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-20 transition"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveTuneFromEditor(idx)}
                              className="p-1 rounded text-slate-400 hover:text-rose-400 transition ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Transition & Note Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">Transition:</span>
                            <select
                              value={tune.transitionType || "standard_pause"}
                              onChange={(e) => handleUpdateTuneProp(idx, "transitionType", e.target.value)}
                              className="bg-black/30 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-slate-200 focus:outline-none w-full"
                            >
                              <option value="standard_pause">Standard Pause</option>
                              <option value="direct_segue">Direct Segue</option>
                              <option value="drum_roll">Drum Roll Bridge</option>
                              <option value="vamp">Vamp to Cue</option>
                            </select>
                          </div>

                          <div>
                            <input
                              type="text"
                              placeholder="Notes (e.g. Kristin trumpet solo)..."
                              value={tune.notes || ""}
                              onChange={(e) => handleUpdateTuneProp(idx, "notes", e.target.value)}
                              className="bg-black/30 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-slate-200 focus:outline-none w-full"
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right Column: Chart Catalog Browser (5 cols) */}
              <div className="lg:col-span-5 flex flex-col h-full overflow-hidden p-5 space-y-3 bg-black/20">
                <div className="flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-yellow-400" />
                    <h3 className="text-sm font-bold text-white">Select from Catalog</h3>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{catalog.length} Charts</span>
                </div>

                <input
                  type="text"
                  placeholder="Filter charts..."
                  value={searchCatalogQuery}
                  onChange={(e) => setSearchCatalogQuery(e.target.value)}
                  style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                  className="w-full border rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400 font-medium shrink-0"
                />

                <div className="flex-1 overflow-y-auto space-y-2 pr-1 [scrollbar-width:thin]">
                  {catalog
                    .filter((c) =>
                      c.title.toLowerCase().includes(searchCatalogQuery.toLowerCase()) ||
                      (c.artist || "").toLowerCase().includes(searchCatalogQuery.toLowerCase())
                    )
                    .map((song) => (
                      <div
                        key={song.id}
                        style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                        className="border rounded-xl p-2.5 flex items-center justify-between gap-2 hover:border-slate-600 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{song.title}</div>
                          <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                            <span>Key: {song.keySignature || "Bb"}</span>
                            <span>{song.tempoBpm || 120} BPM</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddTuneToEditor(song)}
                          className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-2 py-1 rounded-lg text-xs flex items-center gap-1 transition shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: ASSIGN REUSABLE SETLIST TO GIG MODAL
          ========================================================================= */}
      {assigningSetlist && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div 
            style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
            className="border rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-yellow-400" />
                <h3 className="text-base font-bold text-white">Assign Setlist to Gig</h3>
              </div>
              <button
                type="button"
                onClick={() => setAssigningSetlist(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Selected Setlist</div>
                <div className="text-sm font-bold text-white">{assigningSetlist.name}</div>
                <div className="text-xs text-yellow-400 font-mono">
                  {assigningSetlist.tunes?.length || 0} charts • ~{assigningSetlist.targetDurationMinutes || 45} min
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Target Gig:</label>
                <select
                  value={targetGigIdToAssign}
                  onChange={(e) => setTargetGigIdToAssign(e.target.value)}
                  style={{ backgroundColor: "var(--ebb-surface-muted)", borderColor: "var(--ebb-border)" }}
                  className="w-full border rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none focus:border-yellow-400"
                >
                  {gigs.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.date} — {g.title} {g.venue ? `(${g.venue})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Assigning this setlist will link the sequence to the gig&apos;s call sheet and stage view mode. Reusable setlist usage analytics will also increment automatically.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setAssigningSetlist(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isAssigning || !targetGigIdToAssign}
                onClick={handleConfirmAssignToGig}
                className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow disabled:opacity-50 cursor-pointer"
              >
                {isAssigning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Assign Setlist</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: MANAGE SETLIST CATEGORIES (ADMIN ONLY) */}
      {isCategoryModalOpen && userIsAdmin && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            style={{ backgroundColor: "var(--ebb-surface)", borderColor: "var(--ebb-border)" }}
            className="border rounded-3xl w-full max-w-xl p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-yellow-400" />
                  Manage Setlist Categories
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add, rename, recolor, or remove categories available in the Setlist Studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Existing Category Rows */}
            <div className="space-y-2.5">
              {categoryDrafts.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-2.5"
                >
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 w-fit ${cat.color}`}>
                    Preview
                  </span>
                  <input
                    type="text"
                    value={cat.label}
                    onChange={(e) => {
                      const next = [...categoryDrafts];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setCategoryDrafts(next);
                    }}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-yellow-400"
                  />
                  <select
                    aria-label={`Color for ${cat.label}`}
                    value={cat.color}
                    onChange={(e) => {
                      const next = [...categoryDrafts];
                      next[idx] = { ...next[idx], color: e.target.value };
                      setCategoryDrafts(next);
                    }}
                    className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-[11px] text-slate-200 focus:outline-none focus:border-yellow-400"
                  >
                    {SETLIST_CATEGORY_COLOR_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.className}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (categoryDrafts.length <= 1) {
                        toast.error("You must keep at least one setlist category.");
                        return;
                      }
                      setCategoryDrafts(categoryDrafts.filter((_, i) => i !== idx));
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                    title="Remove category"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add New Category */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                Add New Category
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newCategoryLabel}
                  onChange={(e) => setNewCategoryLabel(e.target.value)}
                  placeholder="e.g. Second Line, Holiday Parade..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
                />
                <select
                  aria-label="New category color"
                  value={newCategoryColor}
                  onChange={(e) => setNewCategoryColor(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-yellow-400"
                >
                  {SETLIST_CATEGORY_COLOR_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.className}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCategoryDraft}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-yellow-400 border border-slate-700 font-bold text-xs flex items-center justify-center gap-1 transition cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {/* Save / Cancel */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingCategories}
                onClick={handleSaveCategories}
                className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow disabled:opacity-50 cursor-pointer"
              >
                {savingCategories ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Categories</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Save / Discard Bar for Active Gig Sequence */}
      <UnsavedChangesBar
        isDirty={isGigDirty}
        isSaving={saving}
        onSave={handleSaveGigSetlist}
        onDiscard={handleDiscardGigSetlist}
        saveLabel="Save Gig Setlist"
        message="Unsaved Setlist Changes"
        subMessage={`You have unsaved sequence changes for ${selectedGig?.title || "this gig"}.`}
      />
    </div>
  );
}
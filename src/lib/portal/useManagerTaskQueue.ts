"use client";

import { useState, useEffect, useMemo, useCallback, useSyncExternalStore } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  arrayUnion,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/AuthContext";
import {
  canManageGigs,
  canManageCatalog,
  canManageContent,
  canManageContactInbox,
  canManageTestimonials,
  canManageFinances,
  canManageAuditions,
  canManageRoster,
  isAdmin,
  isSectionLeader,
} from "@/lib/auth/permissions";
import { NotificationSchema, AppNotification } from "@/lib/schema/notification";

export interface ManagerTaskItem {
  id: string;
  category:
    | "inquiries"
    | "suggestions"
    | "comments"
    | "contacts"
    | "testimonials"
    | "reimbursements"
    | "auditions"
    | "onboarding";
  title: string;
  description: string;
  latestSummary?: string;
  latestActivityAt?: string;
  count: number;
  itemIds: string[];
  href: string;
  priority: "urgent" | "normal" | "low";
}

export interface ManagerTaskQueueResult {
  totalCount: number;
  managerTaskCount: number;
  dispatchCount: number;
  tasks: ManagerTaskItem[];
  allTasks: ManagerTaskItem[];
  recentDispatches: AppNotification[];
  loading: boolean;
  markDispatchAsRead: (notificationId: string) => Promise<void>;
  markAllDispatchesAsRead: () => Promise<void>;
  dismissTask: (taskId: string) => void;
  undismissTask: (taskId: string) => void;
  clearAllTasks: () => void;
  clearAll: () => Promise<void>;
  isTaskDismissed: (taskId: string) => boolean;
}

interface QueueSnapshotState {
  ids: string[];
  latestSummary?: string;
  latestActivityAt?: string;
}

const EMPTY_QUEUE: QueueSnapshotState = { ids: [] };
const DISMISSED_SYNC_EVENT = "ebb-dismissed-tasks-sync";

function getCreatedAtMs(value: unknown): number {
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis?: unknown }).toMillis === "function") {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function getLatestIsoFromMs(ms: number): string | undefined {
  return ms > 0 ? new Date(ms).toISOString() : undefined;
}

function useDismissedTaskIds(storageKey: string): [Record<string, string[]>, (next: Record<string, string[]>) => void] {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === "undefined") return () => {};
      const handleStorage = (e: StorageEvent) => {
        if (!e.key || e.key === storageKey) {
          onStoreChange();
        }
      };
      const handleSync = () => onStoreChange();
      window.addEventListener("storage", handleStorage);
      window.addEventListener(DISMISSED_SYNC_EVENT, handleSync);
      return () => {
        window.removeEventListener("storage", handleStorage);
        window.removeEventListener(DISMISSED_SYNC_EVENT, handleSync);
      };
    },
    [storageKey]
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined") return "{}";
    try {
      return localStorage.getItem(storageKey) || "{}";
    } catch {
      return "{}";
    }
  }, [storageKey]);

  const rawJson = useSyncExternalStore(subscribe, getSnapshot, () => "{}");

  const dismissedMap = useMemo<Record<string, string[]>>(() => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      const sanitized: Record<string, string[]> = {};
      Object.entries(parsed).forEach(([key, val]) => {
        if (Array.isArray(val)) {
          sanitized[key] = val.filter((entry): entry is string => typeof entry === "string");
        }
      });
      return sanitized;
    } catch {
      return {};
    }
  }, [rawJson]);

  const saveDismissed = useCallback(
    (next: Record<string, string[]>) => {
      if (typeof window === "undefined") return;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        window.dispatchEvent(new Event(DISMISSED_SYNC_EVENT));
      } catch (e) {
        console.warn("Could not save dismissed tasks to localStorage", e);
      }
    },
    [storageKey]
  );

  return [dismissedMap, saveDismissed];
}

export function useManagerTaskQueue(): ManagerTaskQueueResult {
  const { profile, loading: authLoading } = useAuth();

  // Task queue snapshots (document IDs + optional latest item summary)
  const [inquiryQueue, setInquiryQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [suggestionQueue, setSuggestionQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [flaggedCommentQueue, setFlaggedCommentQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [contactInboxQueue, setContactInboxQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [testimonialQueue, setTestimonialQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [reimbursementQueue, setReimbursementQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [auditionQueue, setAuditionQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);
  const [pendingUserQueue, setPendingUserQueue] = useState<QueueSnapshotState>(EMPTY_QUEUE);

  // In-app broadcast dispatches
  const [dispatches, setDispatches] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  // Dismissed manager task item IDs (persisted per-user and synchronized across bells/tabs)
  const storageKey = profile?.uid ? `ebb_dismissed_task_ids_${profile.uid}` : "ebb_dismissed_task_ids_guest";
  const [dismissedIds, saveDismissed] = useDismissedTaskIds(storageKey);

  const isUserAdmin = isAdmin(profile);
  const hasGigPerms = canManageGigs(profile);
  const hasCatalogPerms = canManageCatalog(profile);
  const hasContentPerms = canManageContent(profile);
  const hasContactInboxPerms = canManageContactInbox(profile);
  const hasTestimonialPerms = canManageTestimonials(profile);
  const hasFinancePerms = canManageFinances(profile);
  const hasAuditionPerms = canManageAuditions(profile);
  const hasRosterPerms = canManageRoster(profile);

  // 1. Subscribe to personal dispatches / notifications
  useEffect(() => {
    if (authLoading || !profile?.uid) return;

    const q = query(
      collection(db, "notifications"),
      orderBy("createdAt", "desc"),
      limit(25)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const unreadList: AppNotification[] = [];
        snap.forEach((d) => {
          const parsed = NotificationSchema.safeParse({ id: d.id, ...d.data() });
          if (parsed.success) {
            const n = parsed.data;
            const isForMe =
              n.recipientUid === "all" ||
              n.recipientUid === profile.uid ||
              (profile.sectionId && n.recipientUid === `section:${profile.sectionId}`) ||
              (profile.roles && profile.roles.some((r) => n.recipientUid === `role:${r}`));
            const isRead = (n.readUids || []).includes(profile.uid);
            if (isForMe && !isRead) {
              unreadList.push(n);
            }
          }
        });
        setDispatches(unreadList);
        setLoading(false);
      },
      (err) => {
        console.warn("Notice: notifications subscriber note:", err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [authLoading, profile?.uid, profile?.sectionId, profile?.roles]);

  // 2. Subscribe to New / Pending Public Gig Booking Inquiries (Gig Manager / Admin)
  useEffect(() => {
    if (authLoading || (!hasGigPerms && !isUserAdmin)) {
      return;
    }

    const q = query(
      collection(db, "inquiries"),
      where("status", "in", ["new", "pending", "reviewing"])
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: { id: string; createdAtMs: number; summary: string }[] = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.convertedGigId) return;
          const eventTitle = typeof data.eventTitle === "string" ? data.eventTitle.trim() : "";
          const clientName = typeof data.clientName === "string" ? data.clientName.trim() : "";
          const summaryParts = [eventTitle || "Booking Request", clientName].filter(Boolean);
          rows.push({
            id: d.id,
            createdAtMs: getCreatedAtMs(data.createdAt),
            summary: `Latest: ${summaryParts.join(" — ")}`,
          });
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setInquiryQueue({
          ids: rows.map((r) => r.id),
          latestSummary: rows[0]?.summary,
          latestActivityAt: getLatestIsoFromMs(rows[0]?.createdAtMs ?? 0),
        });
      },
      (err) => console.warn("Notice: inquiries count subscriber note:", err)
    );

    return () => {
      unsub();
      setInquiryQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasGigPerms, isUserAdmin]);

  // 3. Subscribe to Song Suggestions Awaiting Review (Catalog Manager / Admin)
  useEffect(() => {
    if (authLoading || (!hasCatalogPerms && !isUserAdmin)) {
      return;
    }

    const unsub = onSnapshot(
      collection(db, "suggestions"),
      (snap) => {
        const ids: string[] = [];
        let latestMs = 0;
        snap.forEach((d) => {
          const data = d.data();
          const st = data.status;
          if (!data.isArchived && (st === "submitted" || st === "under_review" || st === "pitched" || st === "in_review")) {
            ids.push(d.id);
            const ms = Math.max(getCreatedAtMs(data.createdAt), getCreatedAtMs(data.updatedAt));
            if (ms > latestMs) latestMs = ms;
          }
        });
        setSuggestionQueue({ ids, latestActivityAt: getLatestIsoFromMs(latestMs) });
      },
      (err) => console.warn("Notice: suggestions count subscriber note:", err)
    );

    return () => {
      unsub();
      setSuggestionQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasCatalogPerms, isUserAdmin]);

  // 4. Subscribe to Flagged Comments (Web Manager / Community Manager / Admin)
  useEffect(() => {
    if (authLoading || (!hasContentPerms && !isUserAdmin)) {
      return;
    }

    const q = query(collection(db, "comments"), where("isFlagged", "==", true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const ids: string[] = [];
        let latestMs = 0;
        snap.forEach((d) => {
          ids.push(d.id);
          const data = d.data();
          const ms = Math.max(getCreatedAtMs(data.updatedAt), getCreatedAtMs(data.createdAt));
          if (ms > latestMs) latestMs = ms;
        });
        setFlaggedCommentQueue({ ids, latestActivityAt: getLatestIsoFromMs(latestMs) });
      },
      (err) => console.warn("Notice: flagged comments subscriber note:", err)
    );

    return () => {
      unsub();
      setFlaggedCommentQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasContentPerms, isUserAdmin]);

  // 5. Subscribe to New / Unread Public Contact Form Messages (Community / Web / Gig Manager / Admin)
  useEffect(() => {
    if (authLoading || (!hasContactInboxPerms && !isUserAdmin)) {
      return;
    }

    const q = query(
      collection(db, "contact_messages"),
      where("status", "in", ["new", "unread"])
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: { id: string; createdAtMs: number; summary: string }[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const subject = typeof data.subject === "string" ? data.subject.trim() : "";
          const name = typeof data.name === "string" ? data.name.trim() : "";
          const summaryParts = [subject || "Contact Message", name].filter(Boolean);
          rows.push({
            id: d.id,
            createdAtMs: getCreatedAtMs(data.createdAt),
            summary: `Latest: ${summaryParts.join(" — ")}`,
          });
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setContactInboxQueue({
          ids: rows.map((r) => r.id),
          latestSummary: rows[0]?.summary,
          latestActivityAt: getLatestIsoFromMs(rows[0]?.createdAtMs ?? 0),
        });
      },
      (err) => console.warn("Notice: contact inbox count subscriber note:", err)
    );

    return () => {
      unsub();
      setContactInboxQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasContactInboxPerms, isUserAdmin]);

  // 6. Subscribe to Pending Public Testimonials (Web Manager / Community Manager / Admin)
  useEffect(() => {
    if (authLoading || (!hasTestimonialPerms && !isUserAdmin)) {
      return;
    }

    const q = query(collection(db, "testimonials"), where("status", "==", "pending"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: { id: string; createdAtMs: number; summary: string }[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const authorName = typeof data.authorName === "string" ? data.authorName.trim() : "";
          const rating = typeof data.rating === "number" ? `${data.rating}★ ` : "";
          rows.push({
            id: d.id,
            createdAtMs: getCreatedAtMs(data.createdAt),
            summary: `Latest: ${rating}${authorName || "Fan Review"}`,
          });
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setTestimonialQueue({
          ids: rows.map((r) => r.id),
          latestSummary: rows[0]?.summary,
          latestActivityAt: getLatestIsoFromMs(rows[0]?.createdAtMs ?? 0),
        });
      },
      (err) => console.warn("Notice: testimonials count subscriber note:", err)
    );

    return () => {
      unsub();
      setTestimonialQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasTestimonialPerms, isUserAdmin]);

  // 7. Subscribe to Submitted Reimbursements (Treasurer / Admin)
  useEffect(() => {
    if (authLoading || (!hasFinancePerms && !isUserAdmin)) {
      return;
    }

    const q = query(collection(db, "reimbursements"), where("status", "==", "submitted"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const ids: string[] = [];
        let latestMs = 0;
        snap.forEach((d) => {
          ids.push(d.id);
          const data = d.data();
          const ms = Math.max(getCreatedAtMs(data.createdAt), getCreatedAtMs(data.updatedAt));
          if (ms > latestMs) latestMs = ms;
        });
        setReimbursementQueue({ ids, latestActivityAt: getLatestIsoFromMs(latestMs) });
      },
      (err) => console.warn("Notice: reimbursements count subscriber note:", err)
    );

    return () => {
      unsub();
      setReimbursementQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasFinancePerms, isUserAdmin]);

  // 8. Subscribe to Musician Auditions (Membership Manager / Gig Manager / Section Leader / Admin)
  useEffect(() => {
    if (authLoading || (!hasAuditionPerms && !isUserAdmin)) {
      return;
    }

    const unsub = onSnapshot(
      collection(db, "auditions"),
      (snap) => {
        const rows: { id: string; createdAtMs: number; summary: string }[] = [];
        const mySection = profile?.sectionId;
        const leaderOnly = !isUserAdmin && !hasRosterPerms && !hasGigPerms && isSectionLeader(profile);

        snap.forEach((d) => {
          const data = d.data();
          const st = data.status;
          if (st === "new" || st === "under_review") {
            if (leaderOnly && mySection && data.targetSectionId !== mySection) {
              return;
            }
            const name = typeof data.name === "string" ? data.name.trim() : "";
            const instrument = typeof data.primaryInstrument === "string" ? data.primaryInstrument.trim() : "";
            rows.push({
              id: d.id,
              createdAtMs: getCreatedAtMs(data.createdAt),
              summary: `Latest: ${name || "Applicant"}${instrument ? ` (${instrument})` : ""}`,
            });
          }
        });
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAuditionQueue({
          ids: rows.map((r) => r.id),
          latestSummary: rows[0]?.summary,
          latestActivityAt: getLatestIsoFromMs(rows[0]?.createdAtMs ?? 0),
        });
      },
      (err) => console.warn("Notice: auditions count subscriber note:", err)
    );

    return () => {
      unsub();
      setAuditionQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasAuditionPerms, isUserAdmin, hasRosterPerms, hasGigPerms, profile]);

  // 9. Subscribe to Pending Account Approvals / Onboarding (Roster / Admin)
  useEffect(() => {
    if (authLoading || (!hasRosterPerms && !isUserAdmin)) {
      return;
    }

    const q = query(collection(db, "users"), where("status", "==", "pending"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const ids: string[] = [];
        let latestMs = 0;
        snap.forEach((d) => {
          ids.push(d.id);
          const data = d.data();
          const ms = Math.max(getCreatedAtMs(data.createdAt), getCreatedAtMs(data.updatedAt));
          if (ms > latestMs) latestMs = ms;
        });
        setPendingUserQueue({ ids, latestActivityAt: getLatestIsoFromMs(latestMs) });
      },
      (err) => console.warn("Notice: pending users subscriber note:", err)
    );

    return () => {
      unsub();
      setPendingUserQueue(EMPTY_QUEUE);
    };
  }, [authLoading, hasRosterPerms, isUserAdmin]);

  // Mark a single dispatch as read
  const markDispatchAsRead = useCallback(
    async (notificationId: string) => {
      if (!profile?.uid || !notificationId) return;
      try {
        await updateDoc(doc(db, "notifications", notificationId), {
          readUids: arrayUnion(profile.uid),
          updatedAt: new Date().toISOString(),
        });
        setDispatches((prev) => prev.filter((n) => n.id !== notificationId));
      } catch (err) {
        console.error("Failed to mark notification as read:", err);
      }
    },
    [profile]
  );

  // Mark all unread dispatches as read
  const markAllDispatchesAsRead = useCallback(async () => {
    if (!profile?.uid || dispatches.length === 0) return;
    try {
      const updates = dispatches.map((n) =>
        updateDoc(doc(db, "notifications", n.id), {
          readUids: arrayUnion(profile.uid),
          updatedAt: new Date().toISOString(),
        })
      );
      await Promise.all(updates);
      setDispatches([]);
    } catch (err) {
      console.error("Failed to mark all dispatches as read:", err);
    }
  }, [profile, dispatches]);

  // Synthesize raw task list
  const rawTasks = useMemo<ManagerTaskItem[]>(() => {
    const list: ManagerTaskItem[] = [];

    if (flaggedCommentQueue.ids.length > 0) {
      const count = flaggedCommentQueue.ids.length;
      list.push({
        id: "flagged-comments",
        category: "comments",
        title: "Comment Moderation",
        description: `${count} comment${count === 1 ? "" : "s"} flagged by members for review`,
        latestActivityAt: flaggedCommentQueue.latestActivityAt,
        count,
        itemIds: flaggedCommentQueue.ids,
        href: "/admin/comments",
        priority: "urgent",
      });
    }

    if (inquiryQueue.ids.length > 0) {
      const count = inquiryQueue.ids.length;
      list.push({
        id: "booking-inquiries",
        category: "inquiries",
        title: "Gig Booking Inquiries",
        description: `${count} new gig booking ${count === 1 ? "inquiry" : "inquiries"} from the public website`,
        latestSummary: inquiryQueue.latestSummary,
        latestActivityAt: inquiryQueue.latestActivityAt,
        count,
        itemIds: inquiryQueue.ids,
        href: "/admin/inquiries",
        priority: "normal",
      });
    }

    if (contactInboxQueue.ids.length > 0) {
      const count = contactInboxQueue.ids.length;
      list.push({
        id: "contact-inbox",
        category: "contacts",
        title: "Public Contact Messages",
        description: `${count} new contact form ${count === 1 ? "submission" : "submissions"} awaiting reply`,
        latestSummary: contactInboxQueue.latestSummary,
        latestActivityAt: contactInboxQueue.latestActivityAt,
        count,
        itemIds: contactInboxQueue.ids,
        href: "/admin/contact-inbox",
        priority: "normal",
      });
    }

    if (testimonialQueue.ids.length > 0) {
      const count = testimonialQueue.ids.length;
      list.push({
        id: "pending-testimonials",
        category: "testimonials",
        title: "Public Fan Reviews",
        description: `${count} submitted testimonial${count === 1 ? "" : "s"} pending approval`,
        latestSummary: testimonialQueue.latestSummary,
        latestActivityAt: testimonialQueue.latestActivityAt,
        count,
        itemIds: testimonialQueue.ids,
        href: "/admin/testimonials",
        priority: "normal",
      });
    }

    if (auditionQueue.ids.length > 0) {
      const count = auditionQueue.ids.length;
      list.push({
        id: "musician-auditions",
        category: "auditions",
        title: "Musician Auditions",
        description: `${count} prospective player application${count === 1 ? "" : "s"} to review`,
        latestSummary: auditionQueue.latestSummary,
        latestActivityAt: auditionQueue.latestActivityAt,
        count,
        itemIds: auditionQueue.ids,
        href: "/admin/auditions",
        priority: "normal",
      });
    }

    if (suggestionQueue.ids.length > 0) {
      const count = suggestionQueue.ids.length;
      list.push({
        id: "tune-suggestions",
        category: "suggestions",
        title: "Song Pitches & Feedback",
        description: `${count} suggestion${count === 1 ? "" : "s"} awaiting catalog review`,
        latestActivityAt: suggestionQueue.latestActivityAt,
        count,
        itemIds: suggestionQueue.ids,
        href: "/admin/suggestions",
        priority: "normal",
      });
    }

    if (reimbursementQueue.ids.length > 0) {
      const count = reimbursementQueue.ids.length;
      list.push({
        id: "expense-claims",
        category: "reimbursements",
        title: "Expense Claims",
        description: `${count} reimbursement claim${count === 1 ? "" : "s"} pending review`,
        latestActivityAt: reimbursementQueue.latestActivityAt,
        count,
        itemIds: reimbursementQueue.ids,
        href: "/portal/finance?tab=reimbursements",
        priority: "normal",
      });
    }

    if (pendingUserQueue.ids.length > 0) {
      const count = pendingUserQueue.ids.length;
      list.push({
        id: "pending-onboarding",
        category: "onboarding",
        title: "Member Onboarding",
        description: `${count} new account${count === 1 ? "" : "s"} pending roster approval`,
        latestActivityAt: pendingUserQueue.latestActivityAt,
        count,
        itemIds: pendingUserQueue.ids,
        href: "/admin/roster",
        priority: "normal",
      });
    }

    return list;
  }, [
    flaggedCommentQueue,
    inquiryQueue,
    contactInboxQueue,
    testimonialQueue,
    auditionQueue,
    suggestionQueue,
    reimbursementQueue,
    pendingUserQueue,
  ]);

function formatTaskDescription(category: ManagerTaskItem["category"], count: number): string {
  switch (category) {
    case "comments":
      return `${count} comment${count === 1 ? "" : "s"} flagged by members for review`;
    case "inquiries":
      return `${count} new gig booking ${count === 1 ? "inquiry" : "inquiries"} from the public website`;
    case "contacts":
      return `${count} new contact form ${count === 1 ? "submission" : "submissions"} awaiting reply`;
    case "testimonials":
      return `${count} submitted testimonial${count === 1 ? "" : "s"} pending approval`;
    case "auditions":
      return `${count} prospective player application${count === 1 ? "" : "s"} to review`;
    case "suggestions":
      return `${count} suggestion${count === 1 ? "" : "s"} awaiting catalog review`;
    case "reimbursements":
      return `${count} reimbursement claim${count === 1 ? "" : "s"} pending review`;
    case "onboarding":
      return `${count} new account${count === 1 ? "" : "s"} pending roster approval`;
  }
}

  // Filter tasks to those with at least one unseen (non-dismissed) item ID
  const tasks = useMemo<ManagerTaskItem[]>(() => {
    const active: ManagerTaskItem[] = [];
    rawTasks.forEach((t) => {
      const dismissedSet = new Set(dismissedIds[t.id] || []);
      const unseenIds = t.itemIds.filter((id) => !dismissedSet.has(id));
      if (unseenIds.length > 0) {
        active.push({
          ...t,
          count: unseenIds.length,
          description: formatTaskDescription(t.category, unseenIds.length),
          itemIds: unseenIds,
        });
      }
    });
    return active;
  }, [rawTasks, dismissedIds]);

  const dismissTask = useCallback(
    (taskId: string) => {
      const task = rawTasks.find((t) => t.id === taskId);
      const idsToDismiss = task ? task.itemIds : [];
      const next = { ...dismissedIds, [taskId]: idsToDismiss };
      saveDismissed(next);
    },
    [rawTasks, dismissedIds, saveDismissed]
  );

  const undismissTask = useCallback(
    (taskId: string) => {
      const next = { ...dismissedIds };
      delete next[taskId];
      saveDismissed(next);
    },
    [dismissedIds, saveDismissed]
  );

  const clearAllTasks = useCallback(() => {
    const next: Record<string, string[]> = { ...dismissedIds };
    rawTasks.forEach((t) => {
      next[t.id] = t.itemIds;
    });
    saveDismissed(next);
  }, [rawTasks, dismissedIds, saveDismissed]);

  const clearAll = useCallback(async () => {
    clearAllTasks();
    await markAllDispatchesAsRead();
  }, [clearAllTasks, markAllDispatchesAsRead]);

  const isTaskDismissed = useCallback(
    (taskId: string) => {
      const task = rawTasks.find((t) => t.id === taskId);
      if (!task) return false;
      const dismissedSet = new Set(dismissedIds[taskId] || []);
      return task.itemIds.every((id) => dismissedSet.has(id));
    },
    [rawTasks, dismissedIds]
  );

  const managerTaskCount = useMemo(() => {
    return tasks.reduce((sum, t) => sum + t.count, 0);
  }, [tasks]);

  const dispatchCount = dispatches.length;
  const totalCount = managerTaskCount + dispatchCount;

  return {
    totalCount,
    managerTaskCount,
    dispatchCount,
    tasks,
    allTasks: rawTasks,
    recentDispatches: dispatches,
    loading,
    markDispatchAsRead,
    markAllDispatchesAsRead,
    dismissTask,
    undismissTask,
    clearAllTasks,
    clearAll,
    isTaskDismissed,
  };
}

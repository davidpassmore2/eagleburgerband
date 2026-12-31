// src/lib/schema/tune.ts
import { z } from "zod";

export const TuneCategoryEnum = z.enum([
  "a_list",
  "b_list",
  "in_development",
  "on_the_bubble",
  "junk_pile",
]);

export type TuneCategory = z.infer<typeof TuneCategoryEnum>;

export interface TuneCategoryMeta {
  id: TuneCategory;
  label: string;
  description: string;
  order: number;
}

export const TUNE_CATEGORIES: readonly TuneCategoryMeta[] = [
  {
    id: "a_list",
    label: "A List",
    description:
      "Members should focus on learning these, as they are likely to be played at every gig.",
    order: 1,
  },
  {
    id: "b_list",
    label: "B List",
    description:
      "Members should learn these, as they may be played at any gig, but less likely.",
    order: 2,
  },
  {
    id: "in_development",
    label: "In Development",
    description:
      "Songs that the band is currently working on and won't be played at gigs yet.",
    order: 3,
  },
  {
    id: "on_the_bubble",
    label: "On the Bubble",
    description:
      "Songs that we haven't given up hope on quite yet.",
    order: 4,
  },
  {
    id: "junk_pile",
    label: "Junk Pile",
    description:
      "Songs that we have moved on from and they won't be played at gigs.",
    order: 5,
  },
] as const;

export const TUNE_CATEGORY_MAP: Record<TuneCategory, TuneCategoryMeta> = {
  a_list: TUNE_CATEGORIES[0],
  b_list: TUNE_CATEGORIES[1],
  in_development: TUNE_CATEGORIES[2],
  on_the_bubble: TUNE_CATEGORIES[3],
  junk_pile: TUNE_CATEGORIES[4],
};

/**
 * Normalizes any canonical category or legacy status/lifecycle value into one of
 * the 5 official song categories.
 */
export function normalizeTuneCategory(
  rawCategory?: string | null,
  rawStatus?: string | null,
  rawLifecycle?: string | null
): TuneCategory {
  const candidates = [rawCategory, rawStatus, rawLifecycle]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim().toLowerCase());

  for (const val of candidates) {
    if (val === "a_list" || val === "active" || val === "active_rotation") {
      return "a_list";
    }
    if (val === "b_list" || val === "in_repertoire") {
      return "b_list";
    }
    if (val === "in_development" || val === "in_rehearsal" || val === "concept") {
      return "in_development";
    }
    if (val === "on_the_bubble" || val === "review") {
      return "on_the_bubble";
    }
    if (val === "junk_pile" || val === "archived") {
      return "junk_pile";
    }
  }

  return "a_list";
}

export function getLegacyStatusForCategory(category: TuneCategory): TuneStatus {
  switch (category) {
    case "a_list":
      return "active";
    case "b_list":
      return "in_repertoire";
    case "in_development":
      return "in_rehearsal";
    case "on_the_bubble":
      return "review";
    case "junk_pile":
      return "archived";
  }
}

export function getLegacyLifecycleForCategory(
  category: TuneCategory
): z.infer<typeof TuneLifecycleEnum> {
  switch (category) {
    case "a_list":
      return "active_rotation";
    case "b_list":
      return "in_repertoire";
    case "in_development":
      return "in_rehearsal";
    case "on_the_bubble":
      return "concept";
    case "junk_pile":
      return "archived";
  }
}

export const TuneLifecycleEnum = z.enum([
  "concept",
  "in_rehearsal",
  "active_rotation",
  "in_repertoire",
  "archived",
]);

export const TuneStatusEnum = z.enum([
  "active",
  "in_repertoire",
  "in_rehearsal",
  "archived",
  "review",
]);

export const ChartAttachmentSchema = z.object({
  sectionId: z.string(),
  partName: z.string(),
  fileUrl: z.string(),
  key: z.string().default(""),
});

export const TuneSchema = z.object({
  id: z.string(),
  title: z.string().min(1, "Title is required"),
  artist: z.string().default(""),
  originalArtist: z.string().default(""),
  arranger: z.string().default(""),
  key: z.string().default(""),
  keySignature: z.string().default(""),
  tempoBpm: z.number().default(120),
  tempo: z.string().default(""),
  meter: z.string().default("4/4"),
  timeSignature: z.string().default("4/4"),
  durationSeconds: z.number().default(180),
  lifecycleStatus: TuneLifecycleEnum.default("active_rotation"),
  status: TuneStatusEnum.default("active"),
  category: TuneCategoryEnum.default("a_list"),
  notes: z.string().default(""),
  driveLink: z.string().default(""),
  parentChartFolderUrl: z.string().default(""),
  audioSampleUrl: z.string().default(""),
  audioReferenceUrl: z.string().default(""),
  chartContactUid: z.string().default(""),
  chartContactName: z.string().default(""),
  tags: z.array(z.string()).default([]),
  slug: z.string().default(""),
  chartAttachments: z.array(ChartAttachmentSchema).default([]),
  upvoteUids: z.array(z.string()).default([]),
  downvoteUids: z.array(z.string()).default([]),
  ratings: z.record(z.string(), z.number().min(1).max(5)).default({}),
  ratingAverage: z.number().default(0),
  ratingCount: z.number().default(0),
  createdAt: z.string().default(() => new Date().toISOString()),
  updatedAt: z.string().default(() => new Date().toISOString()),
});

export type Tune = z.infer<typeof TuneSchema>;
export type TuneStatus = z.infer<typeof TuneStatusEnum>;
export type ChartAttachment = z.infer<typeof ChartAttachmentSchema>;

export const CategoryDriveFolderUrlsSchema = z.object({
  a_list: z.string().default(""),
  b_list: z.string().default(""),
  in_development: z.string().default(""),
  on_the_bubble: z.string().default(""),
  junk_pile: z.string().default(""),
});

export type CategoryDriveFolderUrls = z.infer<typeof CategoryDriveFolderUrlsSchema>;

export const DEFAULT_CATEGORY_DRIVE_FOLDER_URLS: CategoryDriveFolderUrls = {
  a_list: "",
  b_list: "",
  in_development: "",
  on_the_bubble: "",
  junk_pile: "",
};

export const CatalogSettingsSchema = z.object({
  parentDriveFolderUrl: z.string().default(""),
  categoryDriveFolderUrls: CategoryDriveFolderUrlsSchema.default(
    () => ({ ...DEFAULT_CATEGORY_DRIVE_FOLDER_URLS })
  ),
  updatedAt: z.string().default(() => new Date().toISOString()),
  updatedByUid: z.string().default(""),
});

export type CatalogSettings = z.infer<typeof CatalogSettingsSchema>;

/**
 * Converts a song title into a clean, URL-safe slug.
 */
export function slugifySongTitle(title: string): string {
  return (title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-") // replace problematic chars with hyphen
    .replace(/^-+|-+$/g, ""); // trim leading/trailing hyphens
}

/**
 * Calculates average rating (1-5 stars) and count from member votes.
 */
export function calculateTuneScore(ratings: Record<string, number> = {}): {
  average: number;
  count: number;
} {
  const values = Object.values(ratings).filter(
    (v) => typeof v === "number" && v >= 1 && v <= 5
  );
  if (values.length === 0) {
    return { average: 0, count: 0 };
  }
  const sum = values.reduce((acc, curr) => acc + curr, 0);
  const average = Math.round((sum / values.length) * 10) / 10;
  return { average, count: values.length };
}
import { z } from "zod";

export const TaxonomySettingsSchema = z.object({
  managedTags: z.array(z.string()).default([]),
  updatedAt: z.string().default(() => new Date().toISOString()),
  updatedByUid: z.string().default(""),
});

export type TaxonomySettings = z.infer<typeof TaxonomySettingsSchema>;

export function normalizeTagList(rawTags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawTags) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

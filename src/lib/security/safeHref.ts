/**
 * Validates a URL for safe use in `<a href>` attributes.
 * Blocks `javascript:`, `data:`, `vbscript:`, and other unsafe schemes.
 */
export function safeHref(rawUrl?: string | null, fallback = "#"): string {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:")
  ) {
    return trimmed;
  }
  return fallback;
}

/**
 * Escapes HTML special characters to prevent HTML/XSS injection
 * when interpolating user-supplied strings into HTML email templates.
 */
export function escapeHtml(value: unknown): string {
  const str = value == null ? "" : String(value);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Validates an outbound webhook URL strictly against trusted Slack/Discord hosts.
 */
export function isAllowedWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "hooks.slack.com" && parsed.pathname.startsWith("/services/")) {
      return true;
    }
    if (
      (host === "discord.com" || host === "discordapp.com") &&
      parsed.pathname.startsWith("/api/webhooks/")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

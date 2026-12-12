import type { ChatMessage } from "../types/chat";
import type { ModerationConfig } from "../types/config";

/**
 * Basic XSS & control-character sanitization for incoming chat text.
 */
export function sanitizeChatText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "[blocked]")
    .replace(/<\/?[^>]+(>|$)/g, "");
}

function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Applies moderation rules before rendering a bubble:
 * 1. Ignore command prefix messages (e.g., "!", "/")
 * 2. Ignore messages from ignoredUsers (case-insensitive)
 * 3. Censor blacklistedWords (plain words or /regex/ patterns) with "***"
 * 4. Sanitize username & message against XSS
 */
export function moderateChatMessage(
  msg: ChatMessage,
  moderation: ModerationConfig
): ChatMessage | null {
  const cleanUsername = sanitizeChatText(msg.username).trim();
  const cleanMessage = sanitizeChatText(msg.message).trim();

  if (!cleanMessage) return null;

  // 1. Ignore bot command prefixes
  if (moderation.hideCommands && moderation.commandPrefixes.length > 0) {
    const startsWithPrefix = moderation.commandPrefixes.some((prefix) => {
      const p = prefix.trim();
      return p.length > 0 && cleanMessage.startsWith(p);
    });
    if (startsWithPrefix) return null;
  }

  // 2. Ignore specific usernames (case-insensitive)
  if (moderation.ignoredUsers.length > 0) {
    const lowerUser = cleanUsername.toLowerCase();
    const isIgnored = moderation.ignoredUsers.some(
      (u) => u.trim().toLowerCase() === lowerUser
    );
    if (isIgnored) return null;
  }

  // 3. Censor blacklisted words / regex patterns
  let censoredMessage = cleanMessage;
  for (const rawEntry of moderation.blacklistedWords) {
    const entry = rawEntry.trim();
    if (!entry) continue;

    try {
      let pattern: RegExp;
      if (entry.startsWith("/") && entry.endsWith("/") && entry.length > 2) {
        pattern = new RegExp(entry.slice(1, -1), "gi");
      } else {
        pattern = new RegExp(`\\b${escapeRegex(entry)}\\b`, "gi");
      }
      censoredMessage = censoredMessage.replace(pattern, "***");
    } catch {
      // If user typed invalid regex, fall back to literal case-insensitive replacement
      const fallback = new RegExp(escapeRegex(entry), "gi");
      censoredMessage = censoredMessage.replace(fallback, "***");
    }
  }

  return {
    ...msg,
    username: cleanUsername || "Anonim",
    message: censoredMessage,
  };
}

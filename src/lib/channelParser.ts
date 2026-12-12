import type { ChatPlatform } from "../types/chat";

export interface ParsedChannelTarget {
  platform: ChatPlatform;
  target: string;
  autoDetectedPlatform: boolean;
}

export function parseChannelInput(
  rawInput: string,
  selectedPlatform: ChatPlatform
): ParsedChannelTarget {
  const input = rawInput.trim();
  if (!input) {
    return { platform: selectedPlatform, target: "", autoDetectedPlatform: false };
  }

  // Try parsing as URL if it looks like a domain or protocol
  const looksLikeUrl =
    /^https?:\/\//i.test(input) ||
    /^(www\.|m\.)?(twitch\.tv|youtube\.com|youtu\.be|tiktok\.com)\//i.test(input);

  if (looksLikeUrl) {
    try {
      const normalizedUrl = /^https?:\/\//i.test(input)
        ? input
        : `https://${input}`;
      const url = new URL(normalizedUrl);
      const host = url.hostname.toLowerCase();
      const segments = url.pathname.split("/").filter(Boolean);

      if (host.includes("twitch.tv")) {
        const handle = (segments[0] ?? "").replace(/^[@#]/, "").toLowerCase();
        return {
          platform: "twitch",
          target: handle,
          autoDetectedPlatform: true,
        };
      }

      if (host.includes("youtu.be")) {
        const videoId = segments[0] ?? "";
        return {
          platform: "youtube",
          target: videoId,
          autoDetectedPlatform: true,
        };
      }

      if (host.includes("youtube.com")) {
        const vParam = url.searchParams.get("v");
        if (vParam) {
          return {
            platform: "youtube",
            target: vParam,
            autoDetectedPlatform: true,
          };
        }
        if (segments[0] === "live" && segments[1]) {
          return {
            platform: "youtube",
            target: segments[1],
            autoDetectedPlatform: true,
          };
        }
        if (segments[0]?.startsWith("@")) {
          return {
            platform: "youtube",
            target: segments[0],
            autoDetectedPlatform: true,
          };
        }
      }

      if (host.includes("tiktok.com")) {
        const first = segments[0] ?? "";
        const handle = first.startsWith("@") ? first : `@${first}`;
        return {
          platform: "tiktok",
          target: handle,
          autoDetectedPlatform: true,
        };
      }
    } catch {
      // Fall through to plain handle/ID cleanup
    }
  }

  // Plain handle / ID cleanup per platform
  if (selectedPlatform === "twitch") {
    return {
      platform: "twitch",
      target: input.replace(/^[@#]+/, "").toLowerCase(),
      autoDetectedPlatform: false,
    };
  }

  if (selectedPlatform === "tiktok") {
    const clean = input.replace(/^@+/, "");
    return {
      platform: "tiktok",
      target: clean ? `@${clean}` : "",
      autoDetectedPlatform: false,
    };
  }

  return {
    platform: "youtube",
    target: input,
    autoDetectedPlatform: false,
  };
}

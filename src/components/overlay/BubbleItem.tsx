import type React from "react";
import { useState } from "react";
import type { ChatEmote, ChatMessage } from "../../types/chat";
import type { BubbleThemeConfig } from "../../types/config";

interface BubbleItemProps {
  message: ChatMessage;
  config: BubbleThemeConfig;
  exiting?: boolean;
  animate?: boolean;
}

const PLATFORM_STYLES: Record<string, string> = {
  twitch: "bg-purple-600 text-white",
  youtube: "bg-red-600 text-white",
  tiktok: "bg-pink-600 text-white",
};

const BADGE_LABELS: Record<string, { label: string; className: string }> = {
  moderator: {
    label: "MOD",
    className: "bg-emerald-500/25 text-emerald-300 border border-emerald-400/30",
  },
  vip: {
    label: "VIP",
    className: "bg-pink-500/25 text-pink-300 border border-pink-400/30",
  },
  subscriber: {
    label: "SUB",
    className: "bg-amber-500/25 text-amber-300 border border-amber-400/30",
  },
};

function getAnimationClass(
  config: BubbleThemeConfig,
  exiting: boolean,
  animate: boolean
): string {
  if (!animate) return "";
  if (exiting) {
    return config.exitAnimation === "slide" ? "sb-exit-slide" : "sb-exit-fade";
  }

  switch (config.enterAnimation) {
    case "fade":
      return "sb-enter-fade";
    case "bounce":
      return "sb-enter-bounce";
    case "slide":
      return config.alignment === "right"
        ? "sb-enter-slide-right"
        : "sb-enter-slide-left";
    case "pop":
    default:
      return "sb-enter-pop";
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderMessageWithEmotes(
  text: string,
  emotes?: ChatEmote[]
): React.ReactNode {
  if (!emotes || emotes.length === 0) return text;

  const validEmotes = emotes.filter(
    (e) => e.code && e.url.startsWith("https://")
  );
  if (validEmotes.length === 0) return text;

  const emoteMap = new Map(validEmotes.map((e) => [e.code, e.url]));
  const pattern = new RegExp(
    `(${validEmotes.map((e) => escapeRegExp(e.code)).join("|")})`,
    "g"
  );

  const parts = text.split(pattern);
  return parts.map((part, idx) => {
    const url = emoteMap.get(part);
    if (url) {
      return (
        <img
          key={`${idx}-${part}`}
          src={url}
          alt={part}
          title={part}
          loading="lazy"
          className="mx-0.5 inline-block h-[1.35em] w-[1.35em] align-text-bottom object-contain"
        />
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function BubbleItem({
  message,
  config,
  exiting = false,
  animate = true,
}: BubbleItemProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const usernameColor =
    config.usernameColorMode === "custom"
      ? config.customUsernameColor
      : message.color || "#A855F7";

  const initials = message.username.trim().slice(0, 2).toUpperCase();
  const hasRealAvatar =
    !avatarFailed &&
    typeof message.avatar_url === "string" &&
    message.avatar_url.startsWith("https://");

  const alignClass =
    config.alignment === "center"
      ? "mx-auto"
      : config.alignment === "right"
        ? "ml-auto"
        : "mr-auto";

  const animClass = getAnimationClass(config, exiting, animate);

  return (
    <div
      className={`sb-bubble flex max-w-[92%] items-start gap-2.5 ${alignClass} ${animClass}`}
      data-platform={message.platform}
    >
      {config.showAvatar &&
        (hasRealAvatar ? (
          <img
            src={message.avatar_url!}
            alt={message.username}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setAvatarFailed(true)}
            className="sb-avatar h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white/15"
          />
        ) : (
          <div
            className="sb-avatar flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-inner"
            style={{ backgroundColor: usernameColor }}
          >
            {initials}
          </div>
        ))}

      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
          {config.showBadges && (
            <>
              <span
                className={`sb-badge rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  PLATFORM_STYLES[message.platform] ?? "bg-slate-700 text-white"
                }`}
              >
                {message.platform}
              </span>
              {message.badges.map((badge) => {
                const style = BADGE_LABELS[badge.toLowerCase()];
                return (
                  <span
                    key={badge}
                    className={`sb-badge rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      style ? style.className : "bg-white/15 text-slate-200"
                    }`}
                  >
                    {style ? style.label : badge}
                  </span>
                );
              })}
            </>
          )}

          <span className="sb-username truncate" style={{ color: usernameColor }}>
            {message.username}
          </span>

          {config.showTimestamp && (
            <span className="sb-timestamp ml-auto font-mono text-[10px] opacity-60">
              {new Date(message.timestamp).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>

        <p className="sb-message break-words whitespace-pre-wrap">
          {renderMessageWithEmotes(message.message, message.emotes)}
        </p>
      </div>
    </div>
  );
}

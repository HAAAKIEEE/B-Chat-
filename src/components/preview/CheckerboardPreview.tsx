import type React from "react";
import { Eye, Sparkles, Trash2 } from "lucide-react";
import { moderateChatMessage } from "../../lib/moderation";
import { BubbleItem } from "../overlay/BubbleItem";
import type { ChatMessage } from "../../types/chat";
import type { BubbleThemeConfig } from "../../types/config";

const DEMO_PREVIEW_MESSAGES: ChatMessage[] = [
  {
    id: "preview-1",
    username: "RakaGaming",
    message: "Halo semuanya! Live preview transparan OBS-nya keren banget!",
    badges: ["moderator", "subscriber"],
    color: "#38BDF8",
    platform: "twitch",
    timestamp: Date.now() - 120000,
  },
  {
    id: "preview-2",
    username: "NadiaStream",
    message: "Coba ubah warna, blur, atau border radius di panel kiri — langsung berubah instan ✨",
    badges: ["vip"],
    color: "#F472B6",
    platform: "youtube",
    timestamp: Date.now() - 60000,
  },
  {
    id: "preview-3",
    username: "BudiSantoso99",
    message: "Mantap! Ini nanti di OBS latar papan caturnya jadi transparan murni.",
    badges: ["subscriber"],
    color: "#34D399",
    platform: "tiktok",
    timestamp: Date.now() - 15000,
  },
];

interface CheckerboardPreviewProps {
  config: BubbleThemeConfig;
  cssVars: Record<string, string>;
  liveMessages: ChatMessage[];
  onClearMessages: () => void;
  onQuickTest?: () => void;
}

export function CheckerboardPreview({
  config,
  cssVars,
  liveMessages,
  onClearMessages,
  onQuickTest,
}: CheckerboardPreviewProps) {
  const sourceMessages =
    liveMessages.length > 0 ? liveMessages : DEMO_PREVIEW_MESSAGES;
  const moderatedMessages = sourceMessages
    .map((m) => moderateChatMessage(m, config.moderation))
    .filter((m): m is ChatMessage => m !== null);
  const visibleMessages = moderatedMessages.slice(-config.maxMessages);
  const orderedMessages =
    config.direction === "down"
      ? [...visibleMessages].reverse()
      : visibleMessages;

  return (
    <div className="flex h-full min-h-[560px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/80 shadow-xl">
      {/* Preview Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-violet-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Live Preview (Simulasi Transparansi OBS)
            </h2>
            <p className="text-[11px] text-slate-400">
              {liveMessages.length > 0
                ? `Menampilkan ${visibleMessages.length} pesan live WebSocket`
                : "Menampilkan contoh bubble — kirim pesan di Simulator untuk live test"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onQuickTest && (
            <button
              type="button"
              onClick={onQuickTest}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-violet-500"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Test Bubble
            </button>
          )}
          {liveMessages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-slate-700 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset Chat
            </button>
          )}
        </div>
      </div>

      {/* Checkerboard Canvas */}
      <div
        className={`checkerboard-bg flex flex-1 flex-col overflow-y-auto p-5 ${
          config.direction === "up" ? "justify-end" : "justify-start"
        }`}
        style={
          {
            ...(cssVars as React.CSSProperties),
            gap: `${config.gap}px`,
          } as React.CSSProperties
        }
      >
        {orderedMessages.map((msg) => (
          <BubbleItem key={msg.id} message={msg} config={config} />
        ))}
      </div>
    </div>
  );
}

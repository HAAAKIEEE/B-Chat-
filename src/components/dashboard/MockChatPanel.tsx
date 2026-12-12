import { useState } from "react";
import { Send, Sparkles, Radio } from "lucide-react";
import { isTauriRuntime, safeInvoke } from "../../lib/tauri";
import type { ChatPlatform, MockMessagePayload } from "../../types/chat";

const SAMPLE_MESSAGES: Omit<MockMessagePayload, "id" | "timestamp">[] = [
  {
    username: "RakaGaming",
    message: "Halo semuanya! Baru join live, suara sama gambarnya jernih banget!",
    badges: ["moderator", "subscriber"],
    color: "#38BDF8",
    platform: "twitch",
  },
  {
    username: "NadiaStream",
    message: "GG banget barusan clutch 1v3!! 🔥🔥",
    badges: ["vip"],
    color: "#F472B6",
    platform: "youtube",
  },
  {
    username: "BudiSantoso99",
    message: "Bang, nanti habis match ini main map apa lagi? Seru banget nontonnya!",
    badges: ["subscriber"],
    color: "#34D399",
    platform: "tiktok",
  },
  {
    username: "PixelWizard",
    message: "Test pesan pendek!",
    badges: [],
    color: "#FBBF24",
    platform: "twitch",
  },
];

const AVAILABLE_BADGES = ["moderator", "vip", "subscriber"];

interface MockChatPanelProps {
  port: number;
}

export function MockChatPanel({ port }: MockChatPanelProps) {
  const [username, setUsername] = useState("StreamerTester");
  const [message, setMessage] = useState("Halo dari Simulator Mock Chat StreamBubble!");
  const [platform, setPlatform] = useState<ChatPlatform>("twitch");
  const [color, setColor] = useState("#A855F7");
  const [badges, setBadges] = useState<string[]>(["moderator"]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sampleIndex, setSampleIndex] = useState(0);

  const sendPayload = async (payload: MockMessagePayload) => {
    setSending(true);
    setError(null);
    try {
      if (isTauriRuntime()) {
        await safeInvoke("send_mock_message", { payload });
      } else {
        const res = await fetch(`http://localhost:${port}/api/mock`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengirim pesan. Pastikan aplikasi dijalankan lewat `npm run tauri dev`."
      );
    } finally {
      setSending(false);
    }
  };

  const handleQuickTest = async () => {
    const sample = SAMPLE_MESSAGES[sampleIndex % SAMPLE_MESSAGES.length];
    setSampleIndex((i) => i + 1);
    await sendPayload({
      ...sample,
      timestamp: Date.now(),
    });
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !message.trim()) return;
    await sendPayload({
      username: username.trim(),
      message: message.trim(),
      badges,
      color,
      platform,
      timestamp: Date.now(),
    });
  };

  const toggleBadge = (badge: string) => {
    setBadges((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]
    );
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className="h-5 w-5 text-violet-400" />
          <h2 className="text-base font-semibold text-white">Mock Chat Simulator</h2>
        </div>
        <button
          type="button"
          onClick={handleQuickTest}
          disabled={sending}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-violet-500 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          Kirim Pesan Uji Coba
        </button>
      </div>

      <p className="mb-4 text-xs text-slate-400">
        Setiap pesan yang dikirim di sini diproses oleh Rust backend (`send_mock_message`) lalu di-broadcast via WebSocket ke semua client `/overlay`.
      </p>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleCustomSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
              placeholder="Nama pengirim"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Platform
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as ChatPlatform)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
            >
              <option value="twitch">Twitch</option>
              <option value="youtube">YouTube</option>
              <option value="tiktok">TikTok</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Isi Pesan
          </label>
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
            placeholder="Ketik pesan simulasi..."
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">Badges:</span>
            {AVAILABLE_BADGES.map((badge) => {
              const active = badges.includes(badge);
              return (
                <button
                  key={badge}
                  type="button"
                  onClick={() => toggleBadge(badge)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                    active
                      ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/60"
                      : "bg-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {badge}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400">Warna:</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-8 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={sending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Kirim Pesan Kustom
        </button>
      </form>
    </div>
  );
}

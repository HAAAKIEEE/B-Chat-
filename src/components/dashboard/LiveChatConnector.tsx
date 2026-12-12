import { useEffect, useMemo, useState } from "react";
import { Link2, Plug, PlugZap, Unplug } from "lucide-react";
import { parseChannelInput } from "../../lib/channelParser";
import { isTauriRuntime, safeInvoke } from "../../lib/tauri";
import type { ChatPlatform } from "../../types/chat";

interface ChatConnectionStatus {
  connected: boolean;
  platform: ChatPlatform | null;
  channel: string | null;
}

const PLACEHOLDERS: Record<ChatPlatform, string> = {
  twitch: "Tempel URL twitch.tv/username atau ketik username",
  youtube: "Tempel URL live YouTube, Video ID, atau @handle",
  tiktok: "Tempel URL tiktok.com/@username/live atau @username",
};

export function LiveChatConnector() {
  const [platform, setPlatform] = useState<ChatPlatform>("twitch");
  const [channelInput, setChannelInput] = useState("");
  const [status, setStatus] = useState<ChatConnectionStatus>({
    connected: false,
    platform: null,
    channel: null,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(
    () => parseChannelInput(channelInput, platform),
    [channelInput, platform]
  );

  useEffect(() => {
    if (!isTauriRuntime()) return;
    safeInvoke<ChatConnectionStatus>("get_chat_connection_status")
      .then((res) => {
        setStatus(res);
        if (res.platform) setPlatform(res.platform);
        if (res.channel) setChannelInput(res.channel);
      })
      .catch(() => {});
  }, []);

  const handleInputChange = (val: string) => {
    setChannelInput(val);
    const detected = parseChannelInput(val, platform);
    if (detected.autoDetectedPlatform && detected.platform !== platform) {
      setPlatform(detected.platform);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.target) return;
    setLoading(true);
    setError(null);
    try {
      const res = await safeInvoke<ChatConnectionStatus>(
        "connect_chat_platform",
        {
          platform: parsed.platform,
          channel: parsed.target,
        }
      );
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await safeInvoke<ChatConnectionStatus>(
        "disconnect_chat_platform"
      );
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PlugZap className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">
            Koneksi Live Chat Platform
          </h2>
        </div>
        {status.connected && (
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/40">
            Terhubung: {status.channel}
          </span>
        )}
      </div>

      <p className="text-xs text-slate-400">
        Cukup tempel <strong>URL siaran / channel</strong> (misal{" "}
        <code className="text-violet-300">https://twitch.tv/shroud</code>) atau
        ketik username uniknya — platform dan ID unik terdeteksi otomatis.
      </p>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleConnect} className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as ChatPlatform)}
            disabled={loading || status.connected}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-violet-500 disabled:opacity-50"
          >
            <option value="twitch">Twitch (Aktif)</option>
            <option value="youtube">YouTube (Aktif)</option>
            <option value="tiktok">TikTok (Segera)</option>
          </select>

          <input
            type="text"
            value={channelInput}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={loading || status.connected}
            placeholder={PLACEHOLDERS[platform]}
            className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-violet-500 disabled:opacity-50"
          />
        </div>

        {!status.connected && parsed.target && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Link2 className="h-3.5 w-3.5 text-violet-400" />
            <span>Target unik terdeteksi:</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-violet-300">
              {parsed.platform === "twitch" ? `#${parsed.target}` : parsed.target}
            </span>
            <span className="capitalize text-slate-500">
              ({parsed.platform})
            </span>
          </div>
        )}

        <div className="flex gap-2">
          {!status.connected ? (
            <button
              type="submit"
              disabled={loading || !parsed.target}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              <Plug className="h-3.5 w-3.5" />
              {loading ? "Menghubungkan..." : "Hubungkan Live Chat"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600/90 px-3 py-2 text-xs font-medium text-white transition hover:bg-rose-500 disabled:opacity-50"
            >
              <Unplug className="h-3.5 w-3.5" />
              Putuskan Koneksi ({status.channel})
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

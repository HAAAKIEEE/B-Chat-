import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Layers,
  MessageSquare,
  MousePointerClick,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AppearanceForm } from "./components/dashboard/AppearanceForm";
import { FilterSettings } from "./components/dashboard/FilterSettings";
import { LiveChatConnector } from "./components/dashboard/LiveChatConnector";
import { MockChatPanel } from "./components/dashboard/MockChatPanel";
import { PresetManager } from "./components/dashboard/PresetManager";
import { OverlayContainer } from "./components/overlay/OverlayContainer";
import { CheckerboardPreview } from "./components/preview/CheckerboardPreview";
import { useChatSocket } from "./hooks/useChatSocket";
import {
  useThemeCssInjector,
  useThemeRealtimeSync,
} from "./hooks/useThemeConfig";
import { isTauriRuntime, safeInvoke } from "./lib/tauri";
import { ConfigProvider, useConfigStore } from "./store/configStore";
import type { MockMessagePayload } from "./types/chat";

const DEFAULT_PORT = 3838;

const QUICK_PREVIEW_SAMPLES: Omit<MockMessagePayload, "id" | "timestamp">[] = [
  {
    username: "RakaGaming",
    message: "Tampilan bubble barunya clean banget!! 🔥",
    badges: ["moderator", "subscriber"],
    color: "#38BDF8",
    platform: "twitch",
  },
  {
    username: "NadiaStream",
    message: "Efek glassmorphism + font-nya cocok banget sama overlay game ini!",
    badges: ["vip"],
    color: "#F472B6",
    platform: "youtube",
  },
  {
    username: "BudiSantoso99",
    message: "Bang izin pantau dari TikTok Live, makin rame nih!",
    badges: ["subscriber"],
    color: "#34D399",
    platform: "tiktok",
  },
];

function resolveInitialPort(): number {
  if (typeof window !== "undefined") {
    const locPort = Number(window.location.port);
    if (window.location.pathname === "/overlay" && locPort >= 1024) {
      return locPort;
    }
  }
  return DEFAULT_PORT;
}

type LeftTab = "appearance" | "moderation" | "simulator";

function DashboardView() {
  const { config } = useConfigStore();
  const [port, setPort] = useState<number>(DEFAULT_PORT);
  const [portInput, setPortInput] = useState<string>(String(DEFAULT_PORT));
  const [portStatus, setPortStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftTab>("appearance");
  const [floatingOpen, setFloatingOpen] = useState(false);
  const [clickThrough, setClickThrough] = useState(false);
  const [floatingError, setFloatingError] = useState<string | null>(null);
  const [waylandNotice, setWaylandNotice] = useState<string | null>(null);
  const sampleCounterRef = useRef(0);

  const { status, messages, clearMessages } = useChatSocket({ port });
  const cssVars = useThemeCssInjector(config);
  useThemeRealtimeSync(config, port);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    safeInvoke<number>("get_server_port")
      .then((activePort) => {
        setPort(activePort);
        setPortInput(String(activePort));
      })
      .catch(() => {
        // Tetap pakai default 3838
      });

    safeInvoke<boolean>("is_floating_overlay_open")
      .then((open) => setFloatingOpen(open))
      .catch(() => {});
  }, []);

  const handleToggleFloatingOverlay = async () => {
    setFloatingError(null);
    try {
      if (floatingOpen) {
        await safeInvoke("close_floating_overlay");
        setFloatingOpen(false);
        setClickThrough(false);
        setWaylandNotice(null);
      } else {
        const res = await safeInvoke<{
          open: boolean;
          click_through: boolean;
          wayland_notice: string | null;
        }>("open_floating_overlay");
        setFloatingOpen(res.open);
        setClickThrough(res.click_through);
        setWaylandNotice(res.wayland_notice);
      }
    } catch (err) {
      setFloatingError(
        err instanceof Error ? err.message : String(err)
      );
    }
  };

  const handleToggleClickThrough = async () => {
    setFloatingError(null);
    const nextState = !clickThrough;
    try {
      const res = await safeInvoke<{
        open: boolean;
        click_through: boolean;
        wayland_notice: string | null;
      }>("toggle_click_through", {
        enabled: nextState,
      });
      setClickThrough(res.click_through);
      if (res.wayland_notice) setWaylandNotice(res.wayland_notice);
    } catch (err) {
      setFloatingError(
        err instanceof Error ? err.message : String(err)
      );
    }
  };

  const overlayUrl = `http://localhost:${port}/overlay`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleChangePort = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(portInput);
    if (!Number.isInteger(parsed) || parsed < 1024 || parsed > 65535) {
      setPortStatus("Masukkan angka port valid (1024 - 65535).");
      return;
    }

    setPortStatus("Mengganti port server...");
    try {
      const boundPort = await safeInvoke<number>("change_server_port", {
        port: parsed,
      });
      setPort(boundPort);
      setPortInput(String(boundPort));
      setPortStatus(`Server berhasil pindah ke port ${boundPort}.`);
    } catch (err) {
      setPortStatus(
        err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "Gagal mengganti port (pastikan berjalan di jendela Desktop Tauri)."
      );
    }
  };

  const handleQuickPreviewTest = async () => {
    const sample =
      QUICK_PREVIEW_SAMPLES[
        sampleCounterRef.current % QUICK_PREVIEW_SAMPLES.length
      ];
    sampleCounterRef.current += 1;
    const payload: MockMessagePayload = {
      ...sample,
      timestamp: Date.now(),
    };

    try {
      if (isTauriRuntime()) {
        await safeInvoke("send_mock_message", { payload });
      } else {
        await fetch(`http://localhost:${port}/api/mock`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
    } catch {
      // Ignore quick preview errors
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="shrink-0 border-b border-slate-800 bg-slate-900/80 px-5 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600/20 text-violet-400 ring-1 ring-violet-500/40">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">
                StreamBubble
              </h1>
              <p className="text-[11px] text-slate-400">
                Studio Kustomisasi Bubble Chat & Live Sync OBS
              </p>
            </div>
          </div>

          {/* OBS URL Quick Copy, Floating Overlay & WS Status */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleFloatingOverlay}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                floatingOpen
                  ? "bg-emerald-600 text-white hover:bg-emerald-500"
                  : "bg-slate-800 text-slate-200 hover:bg-slate-700"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              {floatingOpen ? "Tutup Floating Overlay" : "Floating Overlay"}
            </button>

            {floatingOpen && (
              <button
                type="button"
                onClick={handleToggleClickThrough}
                title="Aktifkan agar klik mouse menembus jendela overlay langsung ke game"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  clickThrough
                    ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <MousePointerClick className="h-3.5 w-3.5" />
                {clickThrough ? "Click-Through ON" : "Click-Through OFF"}
              </button>
            )}

            <div className="flex items-center overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
              <span className="px-2.5 py-1.5 font-mono text-xs text-violet-300">
                {overlayUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1 border-l border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin URL OBS
                  </>
                )}
              </button>
              <a
                href={overlayUrl}
                target="_blank"
                rel="noreferrer"
                title="Buka halaman /overlay di browser"
                className="border-l border-slate-700 px-2 py-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                status === "connected"
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40"
                  : status === "connecting"
                    ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40"
                    : "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/40"
              }`}
            >
              {status === "connected" ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {status === "connected"
                ? `Live :${port}`
                : status === "connecting"
                  ? "Menghubungkan..."
                  : "Terputus"}
            </span>
          </div>
        </div>
      </header>

      {/* 2-Column Workspace */}
      <main className="grid flex-1 grid-cols-1 gap-5 overflow-hidden p-5 lg:grid-cols-12">
        {/* Left Column: Control Panel */}
        <aside className="flex flex-col gap-4 overflow-y-auto pr-1 lg:col-span-5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setLeftTab("appearance")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                leftTab === "appearance"
                  ? "bg-violet-600 text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Tampilan
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("moderation")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                leftTab === "moderation"
                  ? "bg-violet-600 text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Moderasi
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("simulator")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                leftTab === "simulator"
                  ? "bg-violet-600 text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              Simulator
            </button>
          </div>

          {floatingError && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {floatingError}
            </div>
          )}

          {waylandNotice && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {waylandNotice}
            </div>
          )}

          {leftTab === "appearance" && (
            <>
              <PresetManager />
              <AppearanceForm />
            </>
          )}

          {leftTab === "moderation" && <FilterSettings />}

          {leftTab === "simulator" && (
            <>
              <LiveChatConnector />
              <MockChatPanel port={port} />

              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
                <h2 className="text-sm font-semibold text-white">
                  Catatan Transparansi Floating Overlay (Linux)
                </h2>
                <p className="text-xs text-slate-400">
                  Jendela Floating Overlay menggunakan transparansi native OS (always-on-top & borderless). Pada Linux X11/Wayland, pastikan desktop compositor aktif (misal KWin, Mutter, atau Picom) jika latar belakang terlihat hitam solid.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                <h2 className="mb-2 text-sm font-semibold text-white">
                  Pengaturan Port Server Lokal
                </h2>
                <p className="mb-3 text-xs text-slate-400">
                  Ubah port jika terjadi bentrok dengan aplikasi streaming lain.
                </p>
                <form
                  onSubmit={handleChangePort}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="number"
                    min={1024}
                    max={65535}
                    value={portInput}
                    onChange={(e) => setPortInput(e.target.value)}
                    className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-violet-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Terapkan Port
                  </button>
                </form>
                {portStatus && (
                  <p className="mt-2 text-xs text-slate-400">{portStatus}</p>
                )}
              </div>
            </>
          )}
        </aside>

        {/* Right Column: Live Preview (Checkerboard OBS Simulation) */}
        <section className="flex h-full flex-col overflow-hidden lg:col-span-7">
          <CheckerboardPreview
            config={config}
            cssVars={cssVars}
            liveMessages={messages}
            onClearMessages={clearMessages}
            onQuickTest={handleQuickPreviewTest}
          />
        </section>
      </main>
    </div>
  );
}

export default function App() {
  const pathname =
    typeof window !== "undefined" ? window.location.pathname : "/";
  const isOverlay = pathname === "/overlay" || pathname.startsWith("/overlay");
  const isFloating = isOverlay && isTauriRuntime();

  if (isOverlay) {
    return (
      <OverlayContainer
        port={resolveInitialPort()}
        isFloating={isFloating}
      />
    );
  }

  return (
    <ConfigProvider>
      <DashboardView />
    </ConfigProvider>
  );
}

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { GripHorizontal } from "lucide-react";
import { useChatSocket } from "../../hooks/useChatSocket";
import { useThemeCssInjector } from "../../hooks/useThemeConfig";
import { moderateChatMessage } from "../../lib/moderation";
import { isTauriRuntime, safeInvoke } from "../../lib/tauri";
import type { ChatMessage } from "../../types/chat";
import {
  DEFAULT_THEME_CONFIG,
  type BubbleThemeConfig,
} from "../../types/config";
import { BubbleItem } from "./BubbleItem";

interface OverlayContainerProps {
  port: number;
  isFloating?: boolean;
}

interface OverlayQueueItem {
  message: ChatMessage;
  exiting: boolean;
}

function mergeIncomingTheme(
  prev: BubbleThemeConfig,
  incoming: Partial<BubbleThemeConfig>
): BubbleThemeConfig {
  return {
    ...prev,
    ...incoming,
    moderation: {
      ...prev.moderation,
      ...(incoming.moderation ?? {}),
    },
  };
}

export function OverlayContainer({
  port: initialPort,
  isFloating = false,
}: OverlayContainerProps) {
  const [activePort, setActivePort] = useState<number>(initialPort);
  const [theme, setTheme] = useState<BubbleThemeConfig>(DEFAULT_THEME_CONFIG);
  const [queue, setQueue] = useState<OverlayQueueItem[]>([]);
  const [isClickThrough, setIsClickThrough] = useState(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    safeInvoke<number>("get_server_port")
      .then((p) => setActivePort(p))
      .catch(() => {});

    let unlisten: (() => void) | undefined;
    listen<boolean>("click-through-changed", (event) => {
      setIsClickThrough(Boolean(event.payload));
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      unlisten?.();
    };
  }, []);

  const handleStartDragging = (e: React.MouseEvent) => {
    if (!isFloating || isClickThrough || !isTauriRuntime() || e.button !== 0)
      return;
    getCurrentWindow()
      .startDragging()
      .catch(() => {});
  };

  const themeRef = useRef(theme);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const scheduleRemoval = useCallback((id: string) => {
    const existing = timersRef.current.get(`rm-${id}`);
    if (existing) clearTimeout(existing);

    const exitDuration = Math.max(120, themeRef.current.durationMs);
    const removeTimer = setTimeout(() => {
      setQueue((prev) => prev.filter((item) => item.message.id !== id));
      timersRef.current.delete(`rm-${id}`);
    }, exitDuration);

    timersRef.current.set(`rm-${id}`, removeTimer);
  }, []);

  const triggerExit = useCallback(
    (id: string) => {
      const hideTimer = timersRef.current.get(`hide-${id}`);
      if (hideTimer) {
        clearTimeout(hideTimer);
        timersRef.current.delete(`hide-${id}`);
      }

      setQueue((prev) =>
        prev.map((item) =>
          item.message.id === id ? { ...item, exiting: true } : item
        )
      );
      scheduleRemoval(id);
    },
    [scheduleRemoval]
  );

  const handleIncomingMessage = useCallback(
    (rawMsg: ChatMessage) => {
      const currentTheme = themeRef.current;
      const moderated = moderateChatMessage(rawMsg, currentTheme.moderation);
      if (!moderated) return;

      setQueue((prev) => {
        const next = [...prev, { message: moderated, exiting: false }];
        const activeItems = next.filter((item) => !item.exiting);

        if (activeItems.length > currentTheme.maxMessages) {
          const overflowCount = activeItems.length - currentTheme.maxMessages;
          const idsToExit = new Set(
            activeItems.slice(0, overflowCount).map((i) => i.message.id)
          );
          idsToExit.forEach((id) => scheduleRemoval(id));
          return next.map((item) =>
            idsToExit.has(item.message.id) ? { ...item, exiting: true } : item
          );
        }

        return next;
      });

      if (currentTheme.autoHideEnabled && currentTheme.autoHideSeconds > 0) {
        const hideTimer = setTimeout(() => {
          triggerExit(moderated.id);
        }, currentTheme.autoHideSeconds * 1000);
        timersRef.current.set(`hide-${moderated.id}`, hideTimer);
      }
    },
    [scheduleRemoval, triggerExit]
  );

  const handleThemeUpdate = useCallback(
    (incoming: Partial<BubbleThemeConfig>) => {
      setTheme((prev) => mergeIncomingTheme(prev, incoming));
    },
    []
  );

  useChatSocket({
    port: activePort,
    maxHistory: 10,
    onMessage: handleIncomingMessage,
    onThemeConfig: handleThemeUpdate,
  });

  const cssVars = useThemeCssInjector(theme);

  useEffect(() => {
    document.documentElement.classList.add("overlay-mode");
    return () => {
      document.documentElement.classList.remove("overlay-mode");
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, []);

  // Load initial theme config from local server on mount
  useEffect(() => {
    fetch(`http://localhost:${activePort}/api/theme`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === "object") {
          setTheme((prev) =>
            mergeIncomingTheme(prev, data as Partial<BubbleThemeConfig>)
          );
        }
      })
      .catch(() => {
        // Fallback to default or WS push
      });
  }, [activePort]);

  const orderedQueue =
    theme.direction === "down" ? [...queue].reverse() : queue;

  const showFloatingChrome = isFloating && !isClickThrough;

  return (
    <div
      onMouseDown={handleStartDragging}
      className={`group relative flex h-screen w-screen flex-col overflow-hidden p-4 ${
        showFloatingChrome
          ? "cursor-grab active:cursor-grabbing select-none rounded-xl border border-dashed border-violet-400/50 bg-slate-950/20"
          : "bg-transparent"
      } ${theme.direction === "up" ? "justify-end" : "justify-start"}`}
      style={
        {
          ...(cssVars as React.CSSProperties),
          gap: `${theme.gap}px`,
        } as React.CSSProperties
      }
    >
      {showFloatingChrome && (
        <div
          data-tauri-drag-region
          onMouseDown={handleStartDragging}
          className="fixed left-1/2 top-2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/85 px-3 py-1 text-[11px] font-medium text-slate-100 shadow-lg backdrop-blur"
        >
          <GripHorizontal className="h-3.5 w-3.5 text-violet-400" />
          <span>Seret untuk Geser Overlay</span>
        </div>
      )}

      {showFloatingChrome && orderedQueue.length === 0 && (
        <div className="pointer-events-none my-auto rounded-xl border border-white/10 bg-slate-950/75 px-4 py-3 text-center text-xs text-slate-200 backdrop-blur">
          <p className="font-semibold text-violet-300">
            StreamBubble Floating Overlay Aktif
          </p>
          <p className="mt-1 text-[11px] text-slate-300">
            Seret kotak ini ke posisi yang diinginkan, lalu aktifkan{" "}
            <strong>Click-Through ON</strong> di Dashboard agar bingkai hilang & tembus klik.
          </p>
        </div>
      )}

      {orderedQueue.map((item) => (
        <BubbleItem
          key={item.message.id}
          message={item.message}
          config={theme}
          exiting={item.exiting}
        />
      ))}
    </div>
  );
}

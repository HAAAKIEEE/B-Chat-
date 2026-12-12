import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, ServerEvent } from "../types/chat";
import type { BubbleThemeConfig } from "../types/config";

export type SocketStatus = "connecting" | "connected" | "disconnected";

interface UseChatSocketOptions {
  port: number;
  maxHistory?: number;
  onMessage?: (msg: ChatMessage) => void;
  onThemeConfig?: (config: Partial<BubbleThemeConfig>) => void;
}

export function useChatSocket({
  port,
  maxHistory = 50,
  onMessage,
  onThemeConfig,
}: UseChatSocketOptions) {
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const onMessageRef = useRef(onMessage);
  const onThemeConfigRef = useRef(onThemeConfig);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onThemeConfigRef.current = onThemeConfig;
  }, [onThemeConfig]);

  useEffect(() => {
    let isCancelled = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (isCancelled) return;
      setStatus("connecting");

      const wsUrl = `ws://localhost:${port}/ws`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (isCancelled) return;
        setStatus("connected");
        console.info(`[StreamBubble WS] Terhubung ke ${wsUrl}`);
      };

      ws.onmessage = (event) => {
        if (isCancelled) return;
        try {
          const parsed = JSON.parse(event.data) as ServerEvent;
          if (parsed.type === "chat_message") {
            const msg = parsed.payload;
            console.log("[StreamBubble WS] Pesan masuk:", msg);
            setMessages((prev) => {
              const next = [...prev, msg];
              return next.length > maxHistory
                ? next.slice(next.length - maxHistory)
                : next;
            });
            onMessageRef.current?.(msg);
          } else if (parsed.type === "theme_config") {
            onThemeConfigRef.current?.(
              parsed.payload as Partial<BubbleThemeConfig>
            );
          }
        } catch (err) {
          console.error("[StreamBubble WS] Gagal parsing payload:", err);
        }
      };

      ws.onerror = () => {
        // Error akan diikuti oleh onclose yang memicu reconnect otomatis
      };

      ws.onclose = () => {
        if (isCancelled) return;
        setStatus("disconnected");
        reconnectTimer = setTimeout(connect, 2000);
      };
    };

    connect();

    return () => {
      isCancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
      }
    };
  }, [port, maxHistory]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return { status, messages, clearMessages };
}

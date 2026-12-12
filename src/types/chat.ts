export type ChatPlatform = "twitch" | "youtube" | "tiktok";

export interface ChatEmote {
  code: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  username: string;
  message: string;
  badges: string[];
  color: string;
  platform: ChatPlatform;
  timestamp: number;
  avatar_url?: string | null;
  emotes?: ChatEmote[];
}

export interface MockMessagePayload {
  id?: string;
  username: string;
  message: string;
  badges: string[];
  color: string;
  platform: ChatPlatform;
  timestamp?: number;
}

export type ServerEvent =
  | {
      type: "chat_message";
      payload: ChatMessage;
    }
  | {
      type: "theme_config";
      payload: Record<string, unknown>;
    };

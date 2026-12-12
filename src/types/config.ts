export type ChatDirection = "up" | "down";
export type ChatAlignment = "left" | "center" | "right";
export type UsernameColorMode = "original" | "custom";
export type ShadowLevel = "none" | "sm" | "md" | "lg";
export type FontWeightOption = "normal" | "medium" | "bold";
export type EnterAnimation = "fade" | "slide" | "bounce" | "pop";
export type ExitAnimation = "fade" | "slide";

export interface ModerationConfig {
  hideCommands: boolean;
  commandPrefixes: string[];
  ignoredUsers: string[];
  blacklistedWords: string[];
}

export interface BubbleThemeConfig {
  // Layout
  direction: ChatDirection;
  alignment: ChatAlignment;
  maxMessages: number;
  gap: number;
  padding: number;
  borderRadius: number;

  // Warna & Efek
  backgroundColor: string;
  textColor: string;
  usernameColorMode: UsernameColorMode;
  customUsernameColor: string;
  opacity: number; // 0 - 100
  blurEffect: number; // px
  borderWidth: number; // px
  borderColor: string;
  shadow: ShadowLevel;

  // Tipografi
  fontFamily: string;
  nameFontSize: number;
  messageFontSize: number;
  fontWeight: FontWeightOption;

  // Visibilitas
  showAvatar: boolean;
  showBadges: boolean;
  showTimestamp: boolean;

  // Timer
  autoHideEnabled: boolean;
  autoHideSeconds: number;

  // Animasi
  enterAnimation: EnterAnimation;
  exitAnimation: ExitAnimation;
  durationMs: number;

  // Custom CSS
  customCssString: string;

  // Filter Moderasi
  moderation: ModerationConfig;
}

export interface ThemePreset {
  id: string;
  name: string;
  config: BubbleThemeConfig;
  updatedAt: number;
}

export const GOOGLE_FONT_OPTIONS = [
  "Inter",
  "Plus Jakarta Sans",
  "Poppins",
  "Space Grotesk",
  "Nunito",
  "JetBrains Mono",
  "Outfit",
  "Fredoka",
] as const;

export const SYSTEM_FONT_OPTIONS = [
  "system-ui, sans-serif",
  "Arial, sans-serif",
  "Georgia, serif",
  "monospace",
] as const;

export const DEFAULT_THEME_CONFIG: BubbleThemeConfig = {
  direction: "up",
  alignment: "left",
  maxMessages: 10,
  gap: 10,
  padding: 12,
  borderRadius: 16,

  backgroundColor: "#0f172a",
  textColor: "#f8fafc",
  usernameColorMode: "original",
  customUsernameColor: "#a855f7",
  opacity: 85,
  blurEffect: 10,
  borderWidth: 1,
  borderColor: "#334155",
  shadow: "md",

  fontFamily: "Plus Jakarta Sans",
  nameFontSize: 14,
  messageFontSize: 14,
  fontWeight: "normal",

  showAvatar: true,
  showBadges: true,
  showTimestamp: true,

  autoHideEnabled: false,
  autoHideSeconds: 15,

  enterAnimation: "pop",
  exitAnimation: "fade",
  durationMs: 300,

  customCssString: "",

  moderation: {
    hideCommands: true,
    commandPrefixes: ["!", "/"],
    ignoredUsers: ["Nightbot", "StreamElements", "Moobot"],
    blacklistedWords: ["spam", "scam"],
  },
};

export const BUILTIN_PRESETS: ThemePreset[] = [
  {
    id: "preset-glass-dark",
    name: "Glass Dark (Default)",
    config: DEFAULT_THEME_CONFIG,
    updatedAt: 1,
  },
  {
    id: "preset-neon-twitch",
    name: "Neon Purple Stream",
    config: {
      ...DEFAULT_THEME_CONFIG,
      backgroundColor: "#1a0b2e",
      textColor: "#f3e8ff",
      opacity: 90,
      blurEffect: 12,
      borderWidth: 2,
      borderColor: "#9333ea",
      borderRadius: 18,
      shadow: "lg",
      fontFamily: "Space Grotesk",
      fontWeight: "medium",
      enterAnimation: "slide",
    },
    updatedAt: 2,
  },
  {
    id: "preset-minimal-clean",
    name: "Minimal Light",
    config: {
      ...DEFAULT_THEME_CONFIG,
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      usernameColorMode: "custom",
      customUsernameColor: "#6d28d9",
      opacity: 92,
      blurEffect: 6,
      borderWidth: 1,
      borderColor: "#e2e8f0",
      borderRadius: 12,
      shadow: "sm",
      fontFamily: "Inter",
      enterAnimation: "fade",
    },
    updatedAt: 3,
  },
  {
    id: "preset-cozy-pop",
    name: "Cozy Rounded Pop",
    config: {
      ...DEFAULT_THEME_CONFIG,
      backgroundColor: "#1e1b2e",
      textColor: "#fef3c7",
      opacity: 94,
      blurEffect: 0,
      borderWidth: 2,
      borderColor: "#f472b6",
      borderRadius: 24,
      padding: 14,
      shadow: "md",
      fontFamily: "Fredoka",
      nameFontSize: 15,
      messageFontSize: 15,
      enterAnimation: "bounce",
    },
    updatedAt: 4,
  },
];

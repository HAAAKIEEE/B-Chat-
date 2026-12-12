import { useEffect, useMemo } from "react";
import { isTauriRuntime, safeInvoke } from "../lib/tauri";
import {
  GOOGLE_FONT_OPTIONS,
  type BubbleThemeConfig,
  type ShadowLevel,
} from "../types/config";

const SHADOW_MAP: Record<ShadowLevel, string> = {
  none: "none",
  sm: "0 2px 6px rgba(0, 0, 0, 0.28)",
  md: "0 6px 18px rgba(0, 0, 0, 0.38)",
  lg: "0 12px 32px rgba(0, 0, 0, 0.52)",
};

const FONT_WEIGHT_MAP: Record<BubbleThemeConfig["fontWeight"], string> = {
  normal: "400",
  medium: "500",
  bold: "700",
};

function hexToRgba(hex: string, opacityPercent: number): string {
  const alpha = Math.max(0, Math.min(1, opacityPercent / 100));
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }
  return hex;
}

export function buildThemeCssVariables(
  config: BubbleThemeConfig
): Record<string, string> {
  return {
    "--bubble-bg": hexToRgba(config.backgroundColor, config.opacity),
    "--bubble-text": config.textColor,
    "--bubble-username-custom": config.customUsernameColor,
    "--bubble-radius": `${config.borderRadius}px`,
    "--bubble-padding": `${config.padding}px`,
    "--bubble-gap": `${config.gap}px`,
    "--bubble-blur": `${config.blurEffect}px`,
    "--bubble-border-width": `${config.borderWidth}px`,
    "--bubble-border-color": config.borderColor,
    "--bubble-shadow": SHADOW_MAP[config.shadow],
    "--bubble-font-family": config.fontFamily,
    "--bubble-name-size": `${config.nameFontSize}px`,
    "--bubble-msg-size": `${config.messageFontSize}px`,
    "--bubble-font-weight": FONT_WEIGHT_MAP[config.fontWeight],
    "--bubble-anim-duration": `${config.durationMs}ms`,
  };
}

/**
 * Injects Google Font stylesheet & Custom CSS live into document head,
 * and returns CSS variables object for preview or overlay container.
 */
export function useThemeCssInjector(config: BubbleThemeConfig) {
  const cssVars = useMemo(() => buildThemeCssVariables(config), [config]);

  // Dynamic Google Font loader
  useEffect(() => {
    const isGoogleFont = (GOOGLE_FONT_OPTIONS as readonly string[]).includes(
      config.fontFamily
    );
    if (!isGoogleFont) return;

    const id = "streambubble-google-font";
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    const familyQuery = config.fontFamily.replace(/\s+/g, "+");
    link.href = `https://fonts.googleapis.com/css2?family=${familyQuery}:wght@400;500;700&display=swap`;
  }, [config.fontFamily]);

  // Live Custom CSS injector
  useEffect(() => {
    const id = "streambubble-custom-css";
    let styleEl = document.getElementById(id) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = id;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = config.customCssString || "";
  }, [config.customCssString]);

  return cssVars;
}

/**
 * Synchronizes active BubbleThemeConfig to Rust backend -> WebSocket broadcast
 * so OBS Browser Source (/overlay) updates immediately without reloading.
 */
export function useThemeRealtimeSync(
  config: BubbleThemeConfig,
  port: number
) {
  useEffect(() => {
    const timer = setTimeout(() => {
      if (isTauriRuntime()) {
        safeInvoke("update_theme_config", { config }).catch(() => {
          // Ignore if command unavailable
        });
      } else {
        fetch(`http://localhost:${port}/api/theme`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        }).catch(() => {
          // Ignore if local server offline
        });
      }
    }, 60);

    return () => clearTimeout(timer);
  }, [config, port]);
}

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  BUILTIN_PRESETS,
  DEFAULT_THEME_CONFIG,
  type BubbleThemeConfig,
  type ThemePreset,
} from "../types/config";

const STORAGE_ACTIVE_CONFIG_KEY = "streambubble:active-config:v1";
const STORAGE_PRESETS_KEY = "streambubble:presets:v1";
const STORAGE_ACTIVE_PRESET_ID_KEY = "streambubble:active-preset-id:v1";

function mergeThemeConfig(
  raw?: Partial<BubbleThemeConfig>
): BubbleThemeConfig {
  return {
    ...DEFAULT_THEME_CONFIG,
    ...(raw ?? {}),
    moderation: {
      ...DEFAULT_THEME_CONFIG.moderation,
      ...(raw?.moderation ?? {}),
    },
  };
}

function loadActiveConfig(): BubbleThemeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_CONFIG_KEY);
    if (!raw) return DEFAULT_THEME_CONFIG;
    return mergeThemeConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_THEME_CONFIG;
  }
}

function loadPresets(): ThemePreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (!raw) return BUILTIN_PRESETS;
    const parsed = JSON.parse(raw) as ThemePreset[];
    if (!Array.isArray(parsed) || parsed.length === 0) return BUILTIN_PRESETS;
    return parsed.map((p) => ({
      ...p,
      config: mergeThemeConfig(p.config),
    }));
  } catch {
    return BUILTIN_PRESETS;
  }
}

function loadActivePresetId(): string {
  try {
    return (
      localStorage.getItem(STORAGE_ACTIVE_PRESET_ID_KEY) ||
      BUILTIN_PRESETS[0].id
    );
  } catch {
    return BUILTIN_PRESETS[0].id;
  }
}

interface ConfigContextValue {
  config: BubbleThemeConfig;
  presets: ThemePreset[];
  activePresetId: string;
  updateConfig: (patch: Partial<BubbleThemeConfig>) => void;
  setConfig: (next: BubbleThemeConfig) => void;
  resetToDefault: () => void;
  selectPreset: (id: string) => void;
  createPreset: (name: string) => void;
  saveCurrentToPreset: () => void;
  renamePreset: (id: string, newName: string) => void;
  duplicatePreset: (id: string) => void;
  deletePreset: (id: string) => void;
  importPresetJson: (jsonText: string) => { ok: boolean; message: string };
  exportActivePresetJson: () => string;
}

const ConfigContext = createContext<ConfigContextValue | null>(null);

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfigState] = useState<BubbleThemeConfig>(loadActiveConfig);
  const [presets, setPresets] = useState<ThemePreset[]>(loadPresets);
  const [activePresetId, setActivePresetId] = useState<string>(loadActivePresetId);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_CONFIG_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(presets));
    } catch {
      // Ignore storage quota errors
    }
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_PRESET_ID_KEY, activePresetId);
    } catch {
      // Ignore
    }
  }, [activePresetId]);

  const updateConfig = useCallback((patch: Partial<BubbleThemeConfig>) => {
    setConfigState((prev) => ({ ...prev, ...patch }));
  }, []);

  const setConfig = useCallback((next: BubbleThemeConfig) => {
    setConfigState({ ...DEFAULT_THEME_CONFIG, ...next });
  }, []);

  const resetToDefault = useCallback(() => {
    setConfigState(DEFAULT_THEME_CONFIG);
  }, []);

  const selectPreset = useCallback(
    (id: string) => {
      const target = presets.find((p) => p.id === id);
      if (!target) return;
      setActivePresetId(target.id);
      setConfigState({ ...DEFAULT_THEME_CONFIG, ...target.config });
    },
    [presets]
  );

  const createPreset = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newPreset: ThemePreset = {
        id: `preset-${Date.now()}`,
        name: trimmed,
        config: { ...config },
        updatedAt: Date.now(),
      };
      setPresets((prev) => [...prev, newPreset]);
      setActivePresetId(newPreset.id);
    },
    [config]
  );

  const saveCurrentToPreset = useCallback(() => {
    setPresets((prev) =>
      prev.map((p) =>
        p.id === activePresetId
          ? { ...p, config: { ...config }, updatedAt: Date.now() }
          : p
      )
    );
  }, [activePresetId, config]);

  const renamePreset = useCallback((id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setPresets((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, name: trimmed, updatedAt: Date.now() } : p
      )
    );
  }, []);

  const duplicatePreset = useCallback(
    (id: string) => {
      const source = presets.find((p) => p.id === id);
      if (!source) return;
      const copy: ThemePreset = {
        id: `preset-${Date.now()}`,
        name: `${source.name} (Salinan)`,
        config: { ...source.config },
        updatedAt: Date.now(),
      };
      setPresets((prev) => [...prev, copy]);
      setActivePresetId(copy.id);
      setConfigState({ ...copy.config });
    },
    [presets]
  );

  const deletePreset = useCallback(
    (id: string) => {
      setPresets((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((p) => p.id !== id);
        if (activePresetId === id && next.length > 0) {
          setActivePresetId(next[0].id);
          setConfigState({ ...next[0].config });
        }
        return next;
      });
    },
    [activePresetId]
  );

  const importPresetJson = useCallback((jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<ThemePreset> &
        Partial<BubbleThemeConfig>;
      const rawConfig = parsed.config ? parsed.config : parsed;
      const mergedConfig: BubbleThemeConfig = {
        ...DEFAULT_THEME_CONFIG,
        ...(rawConfig as Partial<BubbleThemeConfig>),
      };
      const importedPreset: ThemePreset = {
        id: `preset-import-${Date.now()}`,
        name:
          typeof parsed.name === "string" && parsed.name.trim()
            ? parsed.name.trim()
            : `Impor ${new Date().toLocaleTimeString("id-ID")}`,
        config: mergedConfig,
        updatedAt: Date.now(),
      };
      setPresets((prev) => [...prev, importedPreset]);
      setActivePresetId(importedPreset.id);
      setConfigState(mergedConfig);
      return { ok: true, message: `Preset "${importedPreset.name}" berhasil diimpor.` };
    } catch {
      return { ok: false, message: "Format file JSON tidak valid." };
    }
  }, []);

  const exportActivePresetJson = useCallback(() => {
    const active = presets.find((p) => p.id === activePresetId);
    const payload = {
      name: active?.name ?? "StreamBubble Preset",
      exportedAt: new Date().toISOString(),
      config,
    };
    return JSON.stringify(payload, null, 2);
  }, [activePresetId, config, presets]);

  return (
    <ConfigContext.Provider
      value={{
        config,
        presets,
        activePresetId,
        updateConfig,
        setConfig,
        resetToDefault,
        selectPreset,
        createPreset,
        saveCurrentToPreset,
        renamePreset,
        duplicatePreset,
        deletePreset,
        importPresetJson,
        exportActivePresetJson,
      }}
    >
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfigStore() {
  const ctx = useContext(ConfigContext);
  if (!ctx) {
    throw new Error("useConfigStore must be used inside ConfigProvider");
  }
  return ctx;
}

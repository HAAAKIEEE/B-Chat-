import { useState } from "react";
import {
  ChevronDown,
  Code2,
  Layout,
  Palette,
  Sparkles,
  Type,
} from "lucide-react";
import { useConfigStore } from "../../store/configStore";
import {
  GOOGLE_FONT_OPTIONS,
  SYSTEM_FONT_OPTIONS,
  type ChatAlignment,
  type ChatDirection,
  type EnterAnimation,
  type ExitAnimation,
  type FontWeightOption,
  type ShadowLevel,
  type UsernameColorMode,
} from "../../types/config";

type SectionId = "layout" | "typography" | "colors" | "behavior" | "css";

interface AccordionSectionProps {
  id: SectionId;
  title: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: (id: SectionId) => void;
  children: React.ReactNode;
}

function AccordionSection({
  id,
  title,
  icon,
  open,
  onToggle,
  children,
}: AccordionSectionProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/80">
      <button
        type="button"
        onClick={() => onToggle(id)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-slate-800/60"
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
          <span className="text-violet-400">{icon}</span>
          {title}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div className="space-y-4 border-t border-slate-800/80 px-4 py-4">
          {children}
        </div>
      )}
    </div>
  );
}

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}

function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
  onChange,
}: RangeFieldProps) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-violet-300">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-violet-500"
      />
    </div>
  );
}

export function AppearanceForm() {
  const { config, updateConfig } = useConfigStore();
  const [openSection, setOpenSection] = useState<SectionId | null>("layout");

  const toggleSection = (id: SectionId) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-3">
      {/* 1. Tata Letak */}
      <AccordionSection
        id="layout"
        title="Tata Letak & Dimensi"
        icon={<Layout className="h-4 w-4" />}
        open={openSection === "layout"}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Arah Alur Pesan
            </label>
            <select
              value={config.direction}
              onChange={(e) =>
                updateConfig({ direction: e.target.value as ChatDirection })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="up">Bawah ke Atas (Bottom-to-Top)</option>
              <option value="down">Atas ke Bawah (Top-to-Bottom)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Orientasi Chat
            </label>
            <select
              value={config.alignment}
              onChange={(e) =>
                updateConfig({ alignment: e.target.value as ChatAlignment })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="left">Rata Kiri</option>
              <option value="center">Rata Tengah</option>
              <option value="right">Rata Kanan</option>
            </select>
          </div>
        </div>

        <RangeField
          label="Maksimal Bubble Aktif"
          value={config.maxMessages}
          min={3}
          max={25}
          unit=" pesan"
          onChange={(maxMessages) => updateConfig({ maxMessages })}
        />
        <RangeField
          label="Border Radius"
          value={config.borderRadius}
          min={0}
          max={32}
          onChange={(borderRadius) => updateConfig({ borderRadius })}
        />
        <RangeField
          label="Padding Internal"
          value={config.padding}
          min={6}
          max={28}
          onChange={(padding) => updateConfig({ padding })}
        />
        <RangeField
          label="Jarak Antar Pesan (Gap)"
          value={config.gap}
          min={2}
          max={28}
          onChange={(gap) => updateConfig({ gap })}
        />
      </AccordionSection>

      {/* 2. Tipografi */}
      <AccordionSection
        id="typography"
        title="Tipografi"
        icon={<Type className="h-4 w-4" />}
        open={openSection === "typography"}
        onToggle={toggleSection}
      >
        <div>
          <label className="mb-1 block text-xs text-slate-300">
            Font Family (Google Fonts & Sistem)
          </label>
          <select
            value={config.fontFamily}
            onChange={(e) => updateConfig({ fontFamily: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
          >
            <optgroup label="Google Fonts">
              {GOOGLE_FONT_OPTIONS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </optgroup>
            <optgroup label="Font Sistem Lokal">
              {SYSTEM_FONT_OPTIONS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <RangeField
          label="Ukuran Font Username"
          value={config.nameFontSize}
          min={11}
          max={26}
          onChange={(nameFontSize) => updateConfig({ nameFontSize })}
        />
        <RangeField
          label="Ukuran Font Pesan"
          value={config.messageFontSize}
          min={11}
          max={26}
          onChange={(messageFontSize) => updateConfig({ messageFontSize })}
        />

        <div>
          <label className="mb-1 block text-xs text-slate-300">
            Bobot Teks (Font Weight)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["normal", "medium", "bold"] as FontWeightOption[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => updateConfig({ fontWeight: w })}
                className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                  config.fontWeight === w
                    ? "bg-violet-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      </AccordionSection>

      {/* 3. Warna & Efek Visual */}
      <AccordionSection
        id="colors"
        title="Warna & Efek Visual"
        icon={<Palette className="h-4 w-4" />}
        open={openSection === "colors"}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
            <span>Background</span>
            <input
              type="color"
              value={config.backgroundColor}
              onChange={(e) =>
                updateConfig({ backgroundColor: e.target.value })
              }
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
            <span>Teks Pesan</span>
            <input
              type="color"
              value={config.textColor}
              onChange={(e) => updateConfig({ textColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>
        </div>

        <RangeField
          label="Opacity Latar Bubble"
          value={config.opacity}
          min={0}
          max={100}
          unit="%"
          onChange={(opacity) => updateConfig({ opacity })}
        />

        <RangeField
          label="Glassmorphism Blur"
          value={config.blurEffect}
          min={0}
          max={24}
          onChange={(blurEffect) => updateConfig({ blurEffect })}
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Mode Warna Username
            </label>
            <select
              value={config.usernameColorMode}
              onChange={(e) =>
                updateConfig({
                  usernameColorMode: e.target.value as UsernameColorMode,
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="original">Otomatis (Native)</option>
              <option value="custom">Kustom</option>
            </select>
          </div>

          <label className="flex items-center justify-between self-end rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-300">
            <span>Warna Nama</span>
            <input
              type="color"
              disabled={config.usernameColorMode !== "custom"}
              value={config.customUsernameColor}
              onChange={(e) =>
                updateConfig({ customUsernameColor: e.target.value })
              }
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent disabled:opacity-40"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <RangeField
            label="Tebal Garis Tepi"
            value={config.borderWidth}
            min={0}
            max={6}
            onChange={(borderWidth) => updateConfig({ borderWidth })}
          />
          <label className="flex items-center justify-between self-end rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-300">
            <span>Warna Border</span>
            <input
              type="color"
              value={config.borderColor}
              onChange={(e) => updateConfig({ borderColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-300">
            Bayangan (Drop Shadow)
          </label>
          <div className="grid grid-cols-4 gap-2">
            {(["none", "sm", "md", "lg"] as ShadowLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => updateConfig({ shadow: lvl })}
                className={`rounded-lg py-1.5 text-xs font-medium uppercase transition ${
                  config.shadow === lvl
                    ? "bg-violet-600 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </AccordionSection>

      {/* 4. Perilaku, Visibilitas & Animasi */}
      <AccordionSection
        id="behavior"
        title="Perilaku, Komponen & Animasi"
        icon={<Sparkles className="h-4 w-4" />}
        open={openSection === "behavior"}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: "showAvatar" as const, label: "Avatar" },
            { key: "showBadges" as const, label: "Lencana" },
            { key: "showTimestamp" as const, label: "Waktu" },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            >
              <input
                type="checkbox"
                checked={config[item.key]}
                onChange={(e) =>
                  updateConfig({ [item.key]: e.target.checked })
                }
                className="accent-violet-500"
              />
              {item.label}
            </label>
          ))}
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2.5">
          <label className="flex cursor-pointer items-center justify-between text-xs text-slate-200">
            <span>Auto-Hide Pesan Otomatis</span>
            <input
              type="checkbox"
              checked={config.autoHideEnabled}
              onChange={(e) =>
                updateConfig({ autoHideEnabled: e.target.checked })
              }
              className="accent-violet-500"
            />
          </label>
          {config.autoHideEnabled && (
            <RangeField
              label="Sembunyikan Setelah"
              value={config.autoHideSeconds}
              min={3}
              max={60}
              unit=" detik"
              onChange={(autoHideSeconds) => updateConfig({ autoHideSeconds })}
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Animasi Masuk
            </label>
            <select
              value={config.enterAnimation}
              onChange={(e) =>
                updateConfig({
                  enterAnimation: e.target.value as EnterAnimation,
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="pop">Pop-Up (Scale)</option>
              <option value="slide">Slide-In</option>
              <option value="bounce">Bounce</option>
              <option value="fade">Fade-In</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Animasi Keluar
            </label>
            <select
              value={config.exitAnimation}
              onChange={(e) =>
                updateConfig({
                  exitAnimation: e.target.value as ExitAnimation,
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-500"
            >
              <option value="fade">Fade-Out</option>
              <option value="slide">Slide-Out</option>
            </select>
          </div>
        </div>

        <RangeField
          label="Durasi Transisi Animasi"
          value={config.durationMs}
          min={100}
          max={1000}
          step={50}
          unit="ms"
          onChange={(durationMs) => updateConfig({ durationMs })}
        />
      </AccordionSection>

      {/* 5. Editor Custom CSS */}
      <AccordionSection
        id="css"
        title="Editor Custom CSS (Live Injection)"
        icon={<Code2 className="h-4 w-4" />}
        open={openSection === "css"}
        onToggle={toggleSection}
      >
        <p className="text-[11px] text-slate-400">
          Target kelas tersedia:{" "}
          <code className="text-violet-300">.sb-bubble</code>,{" "}
          <code className="text-violet-300">.sb-username</code>,{" "}
          <code className="text-violet-300">.sb-message</code>,{" "}
          <code className="text-violet-300">.sb-badge</code>,{" "}
          <code className="text-violet-300">.sb-avatar</code>,{" "}
          <code className="text-violet-300">.sb-timestamp</code>.
        </p>
        <textarea
          rows={6}
          spellCheck={false}
          value={config.customCssString}
          onChange={(e) => updateConfig({ customCssString: e.target.value })}
          placeholder={`.sb-bubble {\n  border-left: 4px solid #a855f7;\n}`}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-emerald-300 outline-none focus:border-violet-500"
        />
      </AccordionSection>
    </div>
  );
}

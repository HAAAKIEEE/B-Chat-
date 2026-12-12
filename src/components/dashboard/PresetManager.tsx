import { useRef, useState } from "react";
import {
  CopyPlus,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useConfigStore } from "../../store/configStore";

export function PresetManager() {
  const {
    presets,
    activePresetId,
    selectPreset,
    createPreset,
    saveCurrentToPreset,
    renamePreset,
    duplicatePreset,
    deletePreset,
    resetToDefault,
    exportActivePresetJson,
    importPresetJson,
  } = useConfigStore();

  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePreset = presets.find((p) => p.id === activePresetId);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleSave = () => {
    saveCurrentToPreset();
    flashNotice(`Perubahan disimpan ke "${activePreset?.name ?? "Preset"}".`);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    createPreset(nameInput);
    flashNotice(`Preset "${nameInput.trim()}" dibuat.`);
    setNameInput("");
    setCreating(false);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !activePreset) return;
    renamePreset(activePreset.id, nameInput);
    flashNotice(`Nama preset diubah menjadi "${nameInput.trim()}".`);
    setNameInput("");
    setRenaming(false);
  };

  const handleExport = () => {
    const json = exportActivePresetJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (activePreset?.name ?? "streambubble-preset")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice("File preset .json berhasil diekspor.");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importPresetJson(text);
    flashNotice(res.message);
    e.target.value = "";
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Manajemen Preset</h2>
        <button
          type="button"
          onClick={() => {
            resetToDefault();
            flashNotice("Tampilan direset ke pengaturan default.");
          }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset ke Default
        </button>
      </div>

      {/* Selector */}
      <div className="flex items-center gap-2">
        <select
          value={activePresetId}
          onChange={(e) => selectPreset(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-white outline-none focus:border-violet-500"
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleSave}
          title="Simpan perubahan ke preset aktif"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-violet-500"
        >
          <Save className="h-3.5 w-3.5" />
          Simpan
        </button>
      </div>

      {/* Inline Create / Rename Form */}
      {(creating || renaming) && (
        <form
          onSubmit={creating ? handleCreateSubmit : handleRenameSubmit}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            autoFocus
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={creating ? "Nama preset baru..." : "Nama baru..."}
            className="w-full rounded-lg border border-violet-500/60 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
          >
            OK
          </button>
          <button
            type="button"
            onClick={() => {
              setCreating(false);
              setRenaming(false);
              setNameInput("");
            }}
            className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
          >
            Batal
          </button>
        </form>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setRenaming(false);
            setCreating(true);
            setNameInput("");
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Baru
        </button>

        <button
          type="button"
          onClick={() => {
            setCreating(false);
            setRenaming(true);
            setNameInput(activePreset?.name ?? "");
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
        >
          <Pencil className="h-3.5 w-3.5" />
          Ganti Nama
        </button>

        <button
          type="button"
          onClick={() => {
            if (!activePreset) return;
            duplicatePreset(activePreset.id);
            flashNotice("Preset diduplikasi.");
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
        >
          <CopyPlus className="h-3.5 w-3.5" />
          Duplikasi
        </button>

        <button
          type="button"
          disabled={presets.length <= 1}
          onClick={() => {
            if (!activePreset) return;
            deletePreset(activePreset.id);
            flashNotice("Preset dihapus.");
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Hapus
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            Impor
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {notice && (
        <p className="rounded-lg bg-violet-500/15 px-3 py-1.5 text-xs text-violet-200">
          {notice}
        </p>
      )}
    </div>
  );
}

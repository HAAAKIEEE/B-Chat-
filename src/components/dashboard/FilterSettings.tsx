import { useState } from "react";
import { ShieldAlert, Plus, X } from "lucide-react";
import { useConfigStore } from "../../store/configStore";

interface TagListEditorProps {
  label: string;
  helper: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
}

function TagListEditor({
  label,
  helper,
  placeholder,
  items,
  onChange,
}: TagListEditorProps) {
  const [input, setInput] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (!val) return;
    if (!items.some((i) => i.toLowerCase() === val.toLowerCase())) {
      onChange([...items, val]);
    }
    setInput("");
  };

  const handleRemove = (target: string) => {
    onChange(items.filter((i) => i !== target));
  };

  return (
    <div className="space-y-2">
      <div>
        <label className="block text-xs font-semibold text-slate-200">
          {label}
        </label>
        <p className="text-[11px] text-slate-400">{helper}</p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white outline-none focus:border-violet-500"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {items.length === 0 ? (
          <span className="text-[11px] italic text-slate-500">
            Belum ada entri.
          </span>
        ) : (
          items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-[11px] text-slate-200"
            >
              {item}
              <button
                type="button"
                onClick={() => handleRemove(item)}
                className="text-slate-400 transition hover:text-rose-400"
                title="Hapus"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export function FilterSettings() {
  const { config, updateConfig } = useConfigStore();
  const { moderation } = config;

  const updateModeration = (patch: Partial<typeof moderation>) => {
    updateConfig({
      moderation: {
        ...moderation,
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-violet-400" />
        <div>
          <h2 className="text-sm font-semibold text-white">
            Filter Moderasi & Keamanan Chat
          </h2>
          <p className="text-[11px] text-slate-400">
            Penyaringan berjalan otomatis sebelum bubble ditampilkan di Preview & Overlay OBS.
          </p>
        </div>
      </div>

      {/* Hide bot commands */}
      <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
        <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-200">
          <span>Sembunyikan Pesan Command Bot</span>
          <input
            type="checkbox"
            checked={moderation.hideCommands}
            onChange={(e) =>
              updateModeration({ hideCommands: e.target.checked })
            }
            className="accent-violet-500"
          />
        </label>

        {moderation.hideCommands && (
          <TagListEditor
            label="Awalan Command (Prefix)"
            helper="Pesan yang diawali karakter ini (misal !song, /me) tidak akan tampil."
            placeholder="Contoh: ! atau /"
            items={moderation.commandPrefixes}
            onChange={(commandPrefixes) => updateModeration({ commandPrefixes })}
          />
        )}
      </div>

      {/* Ignored Users */}
      <TagListEditor
        label="Abaikan Nama Pengguna (Ignored Users)"
        helper="Cocokkan tanpa membedakan huruf besar/kecil (misal Nightbot, StreamElements)."
        placeholder="Ketik username bot..."
        items={moderation.ignoredUsers}
        onChange={(ignoredUsers) => updateModeration({ ignoredUsers })}
      />

      {/* Blacklisted Words / Regex */}
      <TagListEditor
        label="Sensor Kata / Regex (Blacklist)"
        helper="Kata cocok diganti menjadi ***. Mendukung kata biasa atau pola /regex/."
        placeholder="Contoh: kasar atau /https?:\/\/\S+/"
        items={moderation.blacklistedWords}
        onChange={(blacklistedWords) => updateModeration({ blacklistedWords })}
      />
    </div>
  );
}

import { invoke } from "@tauri-apps/api/core";

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window
  );
}

export async function safeInvoke<T>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Aplikasi sedang dibuka di browser biasa, bukan di jendela Desktop Tauri. Jalankan `source \"$HOME/.cargo/env\" && npm run tauri dev` lalu gunakan jendela desktop StreamBubble."
    );
  }
  return invoke<T>(cmd, args);
}

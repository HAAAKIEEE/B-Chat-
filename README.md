# StreamBubble (B-Chat)

Aplikasi desktop lintas platform (**Windows, macOS, Linux**) berbasis **Tauri v2 + Rust + React + Tailwind CSS** untuk menampilkan dan mengustomisasi animasi *bubble chat* siaran langsung secara real-time.

## Fitur Utama
- **OBS Browser Source (`http://localhost:3838/overlay`):** Transparan murni (*alpha transparent*), 60fps GPU-accelerated, dengan *port fallback* otomatis.
- **Floating Desktop Overlay:** Jendela sekunder transparan, *frameless*, dapat digeser, dan mendukung *click-through*.
- **Kustomisasi Real-Time & Preset:** Tata letak, tipografi (Google Fonts & font sistem), warna, opacity, *glassmorphism blur*, border, shadow, Custom CSS *live injection*, serta impor/ekspor preset `.json`.
- **Konektor Live Chat:** Mendukung **Twitch Live** (IRC WebSocket anonim) dan **YouTube Live** (tanpa API key, lengkap dengan emoji, emote kustom, dan foto profil), serta **Mock Chat Simulator**.
- **Filter Moderasi & Anti-XSS:** Sembunyikan command bot (`!`, `/`), daftar *ignored users*, dan sensor kata/regex (`***`).

## Pengembangan Lokal
```bash
npm install
npm run tauri dev
```

## Build Installer Lokal
```bash
npm run tauri build
```

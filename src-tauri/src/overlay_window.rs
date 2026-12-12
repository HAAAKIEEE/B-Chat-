use std::path::PathBuf;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

use crate::AppState;

pub const FLOATING_OVERLAY_LABEL: &str = "floating-overlay";

#[derive(Debug, Clone, Serialize)]
pub struct FloatingOverlayResult {
    pub open: bool,
    pub click_through: bool,
    pub wayland_notice: Option<String>,
}

fn detect_wayland_notice() -> Option<String> {
    #[cfg(target_os = "linux")]
    {
        let is_wayland = std::env::var("XDG_SESSION_TYPE")
            .map(|v| v.eq_ignore_ascii_case("wayland"))
            .unwrap_or(false)
            || std::env::var("WAYLAND_DISPLAY").is_ok();

        if is_wayland {
            return Some(
                "Info Linux Wayland (COSMIC/GNOME): compositor Wayland membatasi fitur Always-on-Top otomatis. Untuk streaming, gunakan OBS Browser Source (`http://localhost:3838/overlay`) agar selalu di paling atas dan transparan murni."
                    .to_string(),
            );
        }
    }
    None
}

#[tauri::command]
pub async fn open_floating_overlay(
    app: AppHandle,
    _state: State<'_, AppState>,
) -> Result<FloatingOverlayResult, String> {
    if let Some(existing) = app.get_webview_window(FLOATING_OVERLAY_LABEL) {
        let _ = existing.show();
        let _ = existing.set_always_on_top(true);
        let _ = existing.set_focus();
        return Ok(FloatingOverlayResult {
            open: true,
            click_through: false,
            wayland_notice: detect_wayland_notice(),
        });
    }

    let window = WebviewWindowBuilder::new(
        &app,
        FLOATING_OVERLAY_LABEL,
        WebviewUrl::App(PathBuf::from("overlay")),
    )
    .title("StreamBubble Floating Overlay")
    .inner_size(440.0, 620.0)
    .center()
    .transparent(true)
    .decorations(false)
    .always_on_top(true)
    .visible_on_all_workspaces(true)
    .resizable(true)
    .build()
    .map_err(|e| format!("Gagal membuka jendela Floating Overlay: {}", e))?;

    let _ = window.set_always_on_top(true);

    Ok(FloatingOverlayResult {
        open: true,
        click_through: false,
        wayland_notice: detect_wayland_notice(),
    })
}

#[tauri::command]
pub async fn close_floating_overlay(app: AppHandle) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window(FLOATING_OVERLAY_LABEL) {
        existing
            .close()
            .map_err(|e| format!("Gagal menutup Floating Overlay: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub fn is_floating_overlay_open(app: AppHandle) -> bool {
    app.get_webview_window(FLOATING_OVERLAY_LABEL).is_some()
}

#[tauri::command]
pub async fn toggle_click_through(
    app: AppHandle,
    enabled: bool,
) -> Result<FloatingOverlayResult, String> {
    let window = app
        .get_webview_window(FLOATING_OVERLAY_LABEL)
        .ok_or_else(|| "Jendela Floating Overlay belum dibuka.".to_string())?;

    window
        .set_ignore_cursor_events(enabled)
        .map_err(|e| format!("Gagal mengatur mode click-through: {}", e))?;

    let _ = window.set_always_on_top(true);
    let _ = window.set_focusable(!enabled);
    let _ = window.emit("click-through-changed", enabled);

    Ok(FloatingOverlayResult {
        open: true,
        click_through: enabled,
        wayland_notice: detect_wayland_notice(),
    })
}

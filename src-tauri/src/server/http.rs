use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::{
    extract::State,
    http::StatusCode,
    response::{Html, IntoResponse, Json},
    routing::{get, post},
    Router,
};
use serde_json::json;
use tower_http::{
    cors::{Any, CorsLayer},
    services::{ServeDir, ServeFile},
};
use uuid::Uuid;

use crate::chat::{mock::MockMessagePayload, ChatMessage};
use crate::config::ServerEvent;
use crate::server::{ws::ws_handler, AxumState};

pub fn build_router(state: AxumState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let base_router = Router::new()
        .route("/ws", get(ws_handler))
        .route("/health", get(health_handler))
        .route("/api/mock", post(mock_http_handler))
        .route("/api/theme", get(get_theme_http_handler).post(update_theme_http_handler));

    let router = if let Some(dist_dir) = resolve_dist_dir() {
        let index_file = dist_dir.join("index.html");
        let serve_spa = ServeDir::new(&dist_dir).not_found_service(ServeFile::new(index_file));
        base_router.with_state(state).fallback_service(serve_spa)
    } else {
        // Fallback when `dist/` has not been built yet (e.g. fresh dev environment)
        base_router
            .route("/overlay", get(dev_overlay_fallback))
            .route("/", get(dev_overlay_fallback))
            .with_state(state)
    };

    router.layer(cors)
}

async fn mock_http_handler(
    State(state): State<AxumState>,
    Json(payload): Json<MockMessagePayload>,
) -> impl IntoResponse {
    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let chat_message = ChatMessage {
        id: payload
            .id
            .filter(|id| !id.trim().is_empty())
            .unwrap_or_else(|| Uuid::new_v4().to_string()),
        username: payload.username,
        message: payload.message,
        badges: payload.badges,
        color: payload
            .color
            .filter(|c| !c.trim().is_empty())
            .unwrap_or_else(|| "#9146FF".to_string()),
        platform: payload.platform,
        timestamp: payload.timestamp.unwrap_or(now_ms),
        avatar_url: None,
        emotes: Vec::new(),
    };

    let _ = state.tx.send(ServerEvent::ChatMessage(chat_message.clone()));
    (StatusCode::OK, Json(chat_message))
}

async fn get_theme_http_handler(State(state): State<AxumState>) -> impl IntoResponse {
    let theme = state.latest_theme.read().await.clone();
    (StatusCode::OK, Json(theme))
}

async fn update_theme_http_handler(
    State(state): State<AxumState>,
    Json(config): Json<serde_json::Value>,
) -> impl IntoResponse {
    {
        let mut guard = state.latest_theme.write().await;
        *guard = Some(config.clone());
    }
    let _ = state.tx.send(ServerEvent::ThemeConfig(config.clone()));
    (StatusCode::OK, Json(json!({ "status": "ok" })))
}

async fn health_handler(State(state): State<AxumState>) -> impl IntoResponse {
    let port = state
        .active_port
        .load(std::sync::atomic::Ordering::Relaxed);
    (
        StatusCode::OK,
        Json(json!({
            "status": "ok",
            "service": "StreamBubble Local Server",
            "port": port,
            "overlay_url": format!("http://localhost:{}/overlay", port),
            "ws_url": format!("ws://localhost:{}/ws", port)
        })),
    )
}

async fn dev_overlay_fallback(State(state): State<AxumState>) -> Html<String> {
    let port = state
        .active_port
        .load(std::sync::atomic::Ordering::Relaxed);
    Html(format!(
        r##"<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>StreamBubble Overlay (Fallback)</title>
  <style>
    html, body {{ background: transparent !important; margin: 0; padding: 16px; font-family: system-ui, sans-serif; color: #fff; overflow: hidden; }}
    #chat {{ display: flex; flex-direction: column; gap: 8px; max-width: 480px; }}
    .bubble {{ background: rgba(17, 24, 39, 0.85); border-radius: 12px; padding: 10px 14px; border: 1px solid rgba(255,255,255,0.12); }}
    .user {{ font-weight: 700; margin-right: 6px; }}
  </style>
</head>
<body>
  <div id="chat"></div>
  <script>
    const ws = new WebSocket("ws://localhost:{port}/ws");
    const chat = document.getElementById("chat");
    ws.onmessage = (e) => {{
      const ev = JSON.parse(e.data);
      if (ev.type === "chat_message") {{
        const msg = ev.payload;
        const el = document.createElement("div");
        el.className = "bubble";
        const u = document.createElement("span");
        u.className = "user";
        u.style.color = msg.color || "#a855f7";
        u.textContent = msg.username + ":";
        const t = document.createElement("span");
        t.textContent = " " + msg.message;
        el.appendChild(u);
        el.appendChild(t);
        chat.appendChild(el);
        while (chat.children.length > 15) chat.removeChild(chat.firstChild);
      }}
    }};
  </script>
</body>
</html>"##
    ))
}

fn resolve_dist_dir() -> Option<PathBuf> {
    let candidates = [
        PathBuf::from("../dist"),
        PathBuf::from("dist"),
    ];

    for path in candidates {
        if path.join("index.html").is_file() {
            return Some(path);
        }
    }

    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let bundled = exe_dir.join("dist");
            if bundled.join("index.html").is_file() {
                return Some(bundled);
            }
        }
    }

    None
}

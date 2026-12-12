use std::time::{SystemTime, UNIX_EPOCH};
use tauri::State;
use uuid::Uuid;

use crate::chat::{ChatMessage, ChatPlatform};
use crate::config::ServerEvent;
use crate::AppState;

#[derive(Debug, Clone, serde::Deserialize)]
pub struct MockMessagePayload {
    pub id: Option<String>,
    pub username: String,
    pub message: String,
    #[serde(default)]
    pub badges: Vec<String>,
    pub color: Option<String>,
    pub platform: ChatPlatform,
    pub timestamp: Option<u64>,
}

#[tauri::command]
pub async fn send_mock_message(
    payload: MockMessagePayload,
    state: State<'_, AppState>,
) -> Result<ChatMessage, String> {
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

    // Broadcast to all connected WebSocket clients (ignore error when 0 receivers are active)
    let _ = state.tx.send(ServerEvent::ChatMessage(chat_message.clone()));

    Ok(chat_message)
}

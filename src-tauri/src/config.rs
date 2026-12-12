use serde::{Deserialize, Serialize};
use crate::chat::ChatMessage;

pub const DEFAULT_SERVER_PORT: u16 = 3838;
pub const MAX_PORT_FALLBACK_ATTEMPTS: u16 = 20;
pub const BROADCAST_CHANNEL_CAPACITY: usize = 256;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "payload", rename_all = "snake_case")]
pub enum ServerEvent {
    ChatMessage(ChatMessage),
    ThemeConfig(serde_json::Value),
}

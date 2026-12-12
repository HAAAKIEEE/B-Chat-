pub mod mock;
pub mod tiktok;
pub mod twitch;
pub mod youtube;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ChatPlatform {
    Twitch,
    Youtube,
    Tiktok,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ChatEmote {
    pub code: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub id: String,
    pub username: String,
    pub message: String,
    pub badges: Vec<String>,
    pub color: String,
    pub platform: ChatPlatform,
    pub timestamp: u64,
    #[serde(default)]
    pub avatar_url: Option<String>,
    #[serde(default)]
    pub emotes: Vec<ChatEmote>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatConnectionStatus {
    pub connected: bool,
    pub platform: Option<ChatPlatform>,
    pub channel: Option<String>,
}

#[async_trait]
pub trait ChatAdapter: Send + Sync {
    async fn connect(&mut self, channel: String) -> Result<(), String>;
    async fn disconnect(&mut self) -> Result<(), String>;
}

use async_trait::async_trait;
use tokio::sync::broadcast;

use crate::chat::ChatAdapter;
use crate::config::ServerEvent;

/// Modular placeholder adapter for TikTok Live Chat connector.
/// Ready to be extended without modifying the core broadcast pipeline.
pub struct TikTokChatAdapter {
    _tx: broadcast::Sender<ServerEvent>,
}

impl TikTokChatAdapter {
    pub fn new(tx: broadcast::Sender<ServerEvent>) -> Self {
        Self { _tx: tx }
    }
}

#[async_trait]
impl ChatAdapter for TikTokChatAdapter {
    async fn connect(&mut self, channel: String) -> Result<(), String> {
        Err(format!(
            "Konektor TikTok Live (channel: '{}') belum diaktifkan — gunakan Twitch Live atau Mock Chat Simulator.",
            channel
        ))
    }

    async fn disconnect(&mut self) -> Result<(), String> {
        Ok(())
    }
}

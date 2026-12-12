use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

use async_trait::async_trait;
use futures_util::{SinkExt, StreamExt};
use tokio::sync::{broadcast, oneshot};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use uuid::Uuid;

use crate::chat::{ChatAdapter, ChatMessage, ChatPlatform};
use crate::config::ServerEvent;

const TWITCH_IRC_WS_URL: &str = "wss://irc-ws.chat.twitch.tv:443";

pub struct TwitchChatAdapter {
    tx: broadcast::Sender<ServerEvent>,
    shutdown_tx: Option<oneshot::Sender<()>>,
}

impl TwitchChatAdapter {
    pub fn new(tx: broadcast::Sender<ServerEvent>) -> Self {
        Self {
            tx,
            shutdown_tx: None,
        }
    }
}

#[async_trait]
impl ChatAdapter for TwitchChatAdapter {
    async fn connect(&mut self, channel: String) -> Result<(), String> {
        // Stop existing connection if any
        self.disconnect().await?;

        let clean_channel = extract_twitch_channel(&channel);
        if clean_channel.is_empty() {
            return Err("Username / URL channel Twitch tidak valid.".to_string());
        }

        let (ws_stream, _) = connect_async(TWITCH_IRC_WS_URL)
            .await
            .map_err(|e| format!("Gagal terhubung ke Twitch IRC WebSocket: {}", e))?;

        let (mut write, mut read) = ws_stream.split();

        // Anonymous read-only login with tags & commands capability
        write
            .send(Message::Text(
                "CAP REQ :twitch.tv/tags twitch.tv/commands".to_string(),
            ))
            .await
            .map_err(|e| format!("Gagal mengirim CAP REQ: {}", e))?;
        write
            .send(Message::Text("NICK justinfan12345".to_string()))
            .await
            .map_err(|e| format!("Gagal mengirim NICK: {}", e))?;
        write
            .send(Message::Text(format!("JOIN #{}", clean_channel)))
            .await
            .map_err(|e| format!("Gagal bergabung ke channel #{}: {}", clean_channel, e))?;

        let (shutdown_tx, mut shutdown_rx) = oneshot::channel::<()>();
        self.shutdown_tx = Some(shutdown_tx);
        let broadcast_tx = self.tx.clone();

        tokio::spawn(async move {
            loop {
                tokio::select! {
                    _ = &mut shutdown_rx => {
                        let _ = write.send(Message::Close(None)).await;
                        break;
                    }
                    incoming = read.next() => {
                        match incoming {
                            Some(Ok(Message::Text(raw_frame))) => {
                                for line in raw_frame.lines() {
                                    let trimmed = line.trim();
                                    if trimmed.is_empty() {
                                        continue;
                                    }
                                    if trimmed.starts_with("PING") {
                                        let pong = trimmed.replacen("PING", "PONG", 1);
                                        let _ = write.send(Message::Text(pong)).await;
                                        continue;
                                    }
                                    if let Some(chat_msg) = parse_twitch_irc_privmsg(trimmed) {
                                        let _ = broadcast_tx.send(ServerEvent::ChatMessage(chat_msg));
                                    }
                                }
                            }
                            Some(Ok(Message::Ping(payload))) => {
                                let _ = write.send(Message::Pong(payload)).await;
                            }
                            Some(Ok(Message::Close(_))) | None => break,
                            Some(Err(err)) => {
                                eprintln!("[Twitch IRC] WebSocket error: {}", err);
                                break;
                            }
                            _ => {}
                        }
                    }
                }
            }
        });

        Ok(())
    }

    async fn disconnect(&mut self) -> Result<(), String> {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(());
        }
        Ok(())
    }
}

/// Extracts a clean lowercase Twitch username from a full URL (`https://twitch.tv/name`),
/// `@name`, `#name`, or plain `name`.
pub fn extract_twitch_channel(input: &str) -> String {
    let trimmed = input.trim();
    if let Some(pos) = trimmed.to_lowercase().find("twitch.tv/") {
        let after = &trimmed[pos + "twitch.tv/".len()..];
        let segment = after.split(['/', '?', '#']).next().unwrap_or("");
        return segment.trim_start_matches(['@', '#']).to_lowercase();
    }
    trimmed.trim_start_matches(['@', '#']).to_lowercase()
}

/// Parses a raw Twitch IRC PRIVMSG line (with optional IRCv3 `@tags`) into a normalized `ChatMessage`.
pub fn parse_twitch_irc_privmsg(line: &str) -> Option<ChatMessage> {
    let mut rest = line.trim();
    let mut tags: HashMap<&str, &str> = HashMap::new();

    if rest.starts_with('@') {
        let space_idx = rest.find(' ')?;
        let raw_tags = &rest[1..space_idx];
        for pair in raw_tags.split(';') {
            if let Some((k, v)) = pair.split_once('=') {
                tags.insert(k, v);
            }
        }
        rest = rest[space_idx + 1..].trim_start();
    }

    // Parse prefix `:username!user@user.tmi.twitch.tv`
    let mut fallback_username = "TwitchUser".to_string();
    if rest.starts_with(':') {
        let space_idx = rest.find(' ')?;
        let prefix = &rest[1..space_idx];
        if let Some((nick, _)) = prefix.split_once('!') {
            fallback_username = nick.to_string();
        }
        rest = rest[space_idx + 1..].trim_start();
    }

    // Must be a PRIVMSG command
    if !rest.starts_with("PRIVMSG ") {
        return None;
    }

    // Format: `PRIVMSG #channel :actual message text`
    let msg_split_idx = rest.find(" :")?;
    let message_text = rest[msg_split_idx + 2..].trim();
    if message_text.is_empty() {
        return None;
    }

    let username = tags
        .get("display-name")
        .copied()
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or(fallback_username);

    let color = tags
        .get("color")
        .copied()
        .filter(|c| c.starts_with('#') && c.len() == 7)
        .map(|c| c.to_string())
        .unwrap_or_else(|| "#9146FF".to_string());

    let badges: Vec<String> = tags
        .get("badges")
        .copied()
        .filter(|b| !b.is_empty())
        .map(|raw| {
            raw.split(',')
                .filter_map(|entry| entry.split('/').next())
                .filter(|b| !b.is_empty())
                .map(|b| b.to_string())
                .collect()
        })
        .unwrap_or_default();

    let id = tags
        .get("id")
        .copied()
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(|| Uuid::new_v4().to_string());

    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let timestamp = tags
        .get("tmi-sent-ts")
        .and_then(|ts| ts.parse::<u64>().ok())
        .unwrap_or(now_ms);

    Some(ChatMessage {
        id,
        username,
        message: message_text.to_string(),
        badges,
        color,
        platform: ChatPlatform::Twitch,
        timestamp,
        avatar_url: None,
        emotes: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_standard_twitch_privmsg_with_tags() {
        let raw = "@badge-info=subscriber/12;badges=moderator/1,subscriber/12;color=#1E90FF;display-name=RakaGaming;id=abc-123;tmi-sent-ts=1730000000000 :rakagaming!rakagaming@rakagaming.tmi.twitch.tv PRIVMSG #shroud :GG banget match barusan!";
        let parsed = parse_twitch_irc_privmsg(raw).expect("should parse PRIVMSG");
        assert_eq!(parsed.id, "abc-123");
        assert_eq!(parsed.username, "RakaGaming");
        assert_eq!(parsed.message, "GG banget match barusan!");
        assert_eq!(parsed.color, "#1E90FF");
        assert_eq!(parsed.badges, vec!["moderator", "subscriber"]);
        assert_eq!(parsed.platform, ChatPlatform::Twitch);
        assert_eq!(parsed.timestamp, 1730000000000);
    }

    #[test]
    fn ignores_non_privmsg_lines() {
        let raw = ":tmi.twitch.tv 001 justinfan12345 :Welcome, GLHF!";
        assert!(parse_twitch_irc_privmsg(raw).is_none());
    }

    #[test]
    fn extracts_twitch_username_from_url_and_handles() {
        assert_eq!(
            extract_twitch_channel("https://www.twitch.tv/Shroud?referrer=raid"),
            "shroud"
        );
        assert_eq!(extract_twitch_channel("twitch.tv/xQc/chat"), "xqc");
        assert_eq!(extract_twitch_channel("@RakaGaming"), "rakagaming");
        assert_eq!(extract_twitch_channel("#StreamBubble"), "streambubble");
    }
}

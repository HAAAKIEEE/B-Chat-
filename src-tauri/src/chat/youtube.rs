use std::collections::{HashSet, VecDeque};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use async_trait::async_trait;
use serde_json::{json, Value};
use tokio::sync::{broadcast, oneshot};
use uuid::Uuid;

use crate::chat::{ChatAdapter, ChatEmote, ChatMessage, ChatPlatform};
use crate::config::ServerEvent;

const BROWSER_USER_AGENT: &str =
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const FALLBACK_COLORS: &[&str] = &[
    "#EF4444", "#F97316", "#F59E0B", "#10B981", "#06B6D4", "#3B82F6", "#8B5CF6", "#EC4899",
];

pub struct YouTubeChatAdapter {
    tx: broadcast::Sender<ServerEvent>,
    shutdown_tx: Option<oneshot::Sender<()>>,
}

impl YouTubeChatAdapter {
    pub fn new(tx: broadcast::Sender<ServerEvent>) -> Self {
        Self {
            tx,
            shutdown_tx: None,
        }
    }
}

#[async_trait]
impl ChatAdapter for YouTubeChatAdapter {
    async fn connect(&mut self, channel: String) -> Result<(), String> {
        self.disconnect().await?;

        let watch_url = build_youtube_watch_url(&channel)?;

        let client = reqwest::Client::builder()
            .user_agent(BROWSER_USER_AGENT)
            .timeout(Duration::from_secs(15))
            .build()
            .map_err(|e| format!("Gagal inisialisasi HTTP client: {}", e))?;

        let html = client
            .get(&watch_url)
            .header("Accept-Language", "en-US,en;q=0.9")
            .send()
            .await
            .map_err(|e| format!("Gagal mengakses halaman YouTube ({}): {}", watch_url, e))?
            .text()
            .await
            .map_err(|e| format!("Gagal membaca respon halaman YouTube: {}", e))?;

        let api_key = extract_json_string_field(&html, "INNERTUBE_API_KEY")
            .ok_or_else(|| "Gagal menemukan INNERTUBE_API_KEY dari halaman YouTube.".to_string())?;

        let client_version = extract_json_string_field(&html, "INNERTUBE_CLIENT_VERSION")
            .unwrap_or_else(|| "2.20241126.01.00".to_string());

        let initial_continuation = extract_initial_continuation(&html).ok_or_else(|| {
            "Live chat tidak ditemukan. Pastikan video sedang Live dan fitur Live Chat aktif."
                .to_string()
        })?;

        let (shutdown_tx, mut shutdown_rx) = oneshot::channel::<()>();
        self.shutdown_tx = Some(shutdown_tx);
        let broadcast_tx = self.tx.clone();

        tokio::spawn(async move {
            let mut continuation = initial_continuation;
            let mut seen_ids: HashSet<String> = HashSet::new();
            let mut seen_order: VecDeque<String> = VecDeque::new();
            let mut is_first_poll = true;

            let endpoint = format!(
                "https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key={}",
                api_key
            );

            loop {
                let body = json!({
                    "context": {
                        "client": {
                            "clientName": "WEB",
                            "clientVersion": client_version
                        }
                    },
                    "continuation": continuation
                });

                let resp = tokio::select! {
                    _ = &mut shutdown_rx => break,
                    res = client.post(&endpoint).json(&body).send() => res,
                };

                let mut wait_ms: u64 = 2000;

                match resp {
                    Ok(response) => {
                        if let Ok(json_data) = response.json::<Value>().await {
                            let (messages, next_cont, next_wait) =
                                parse_live_chat_response(&json_data);

                            if let Some(w) = next_wait {
                                wait_ms = w.clamp(1000, 5000);
                            }

                            if let Some(c) = next_cont {
                                continuation = c;
                            } else {
                                // Live stream ended or chat closed
                                break;
                            }

                            // On the very first poll, only emit the last 3 messages so we don't flood the overlay with old backlog
                            let start_idx = if is_first_poll && messages.len() > 3 {
                                messages.len() - 3
                            } else {
                                0
                            };

                            for (idx, msg) in messages.into_iter().enumerate() {
                                if seen_ids.contains(&msg.id) {
                                    continue;
                                }
                                seen_ids.insert(msg.id.clone());
                                seen_order.push_back(msg.id.clone());
                                if seen_order.len() > 500 {
                                    if let Some(old_id) = seen_order.pop_front() {
                                        seen_ids.remove(&old_id);
                                    }
                                }

                                if idx >= start_idx {
                                    let _ = broadcast_tx.send(ServerEvent::ChatMessage(msg));
                                }
                            }
                            is_first_poll = false;
                        }
                    }
                    Err(err) => {
                        eprintln!("[YouTube Live] Polling error: {}", err);
                        wait_ms = 3500;
                    }
                }

                tokio::select! {
                    _ = &mut shutdown_rx => break,
                    _ = tokio::time::sleep(Duration::from_millis(wait_ms)) => {}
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

pub fn build_youtube_watch_url(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Err("URL atau Video ID YouTube tidak boleh kosong.".to_string());
    }

    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        if trimmed.contains("youtu.be/") {
            if let Some(pos) = trimmed.find("youtu.be/") {
                let id = trimmed[pos + "youtu.be/".len()..]
                    .split(['?', '&', '/'])
                    .next()
                    .unwrap_or("");
                if !id.is_empty() {
                    return Ok(format!("https://www.youtube.com/watch?v={}", id));
                }
            }
        }
        return Ok(trimmed.to_string());
    }

    if trimmed.starts_with('@') {
        return Ok(format!("https://www.youtube.com/{}/live", trimmed));
    }

    // Treat as raw YouTube Video ID (e.g. kb7_zAYz5U8)
    Ok(format!("https://www.youtube.com/watch?v={}", trimmed))
}

pub fn extract_json_string_field(html: &str, key: &str) -> Option<String> {
    let needle = format!("\"{}\":\"", key);
    let start = html.find(&needle)? + needle.len();
    let rest = &html[start..];
    let end = rest.find('"')?;
    Some(rest[..end].to_string())
}

pub fn extract_initial_continuation(html: &str) -> Option<String> {
    // Look for liveChatRenderer block first so we grab the live chat continuation, not related videos
    let search_slice = if let Some(idx) = html.find("liveChatRenderer") {
        &html[idx..]
    } else {
        html
    };

    let marker = "\"continuation\":\"";
    let start = search_slice.find(marker)? + marker.len();
    let rest = &search_slice[start..];
    let end = rest.find('"')?;
    let token = &rest[..end];
    if token.is_empty() {
        None
    } else {
        Some(token.to_string())
    }
}

fn pick_user_color(username: &str) -> String {
    let hash = username
        .bytes()
        .fold(0usize, |acc, b| acc.wrapping_mul(31).wrapping_add(b as usize));
    FALLBACK_COLORS[hash % FALLBACK_COLORS.len()].to_string()
}

fn extract_runs_and_emotes(message_obj: &Value) -> (String, Vec<ChatEmote>) {
    if let Some(simple) = message_obj.get("simpleText").and_then(|v| v.as_str()) {
        return (simple.to_string(), Vec::new());
    }

    let mut out = String::new();
    let mut emotes: Vec<ChatEmote> = Vec::new();
    let mut seen_codes: HashSet<String> = HashSet::new();

    if let Some(runs) = message_obj.get("runs").and_then(|v| v.as_array()) {
        for run in runs {
            if let Some(text) = run.get("text").and_then(|v| v.as_str()) {
                out.push_str(text);
            } else if let Some(emoji) = run.get("emoji") {
                let is_custom = emoji
                    .get("isCustomEmoji")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);

                let emoji_id = emoji.get("emojiId").and_then(|v| v.as_str()).unwrap_or("");
                let shortcut = emoji
                    .get("shortcuts")
                    .and_then(|s| s.as_array())
                    .and_then(|arr| arr.first())
                    .and_then(|v| v.as_str());

                let thumb_url = emoji
                    .get("image")
                    .and_then(|img| img.get("thumbnails"))
                    .and_then(|t| t.as_array())
                    .and_then(|arr| arr.last())
                    .and_then(|t| t.get("url"))
                    .and_then(|u| u.as_str())
                    .filter(|u| u.starts_with("https://"));

                if !is_custom && !emoji_id.is_empty() && !emoji_id.starts_with("UC") {
                    // Standard Unicode emoji (e.g. "😂", "😭", "🔥")
                    out.push_str(emoji_id);
                } else if let Some(url) = thumb_url {
                    // Custom YouTube / Membership emote rendered as inline image
                    let code = shortcut
                        .map(|s| s.to_string())
                        .unwrap_or_else(|| format!(":emote_{}:", emotes.len()));
                    out.push_str(&code);
                    if seen_codes.insert(code.clone()) {
                        emotes.push(ChatEmote {
                            code,
                            url: url.to_string(),
                        });
                    }
                } else if let Some(sc) = shortcut {
                    out.push_str(sc);
                } else if !emoji_id.is_empty() {
                    out.push_str(emoji_id);
                }
            }
        }
    }

    (out, emotes)
}

fn extract_badges(renderer: &Value) -> Vec<String> {
    let mut badges = Vec::new();
    if let Some(arr) = renderer.get("authorBadges").and_then(|v| v.as_array()) {
        for entry in arr {
            let badge = &entry["liveChatAuthorBadgeRenderer"];
            if let Some(icon_type) = badge["icon"]["iconType"].as_str() {
                match icon_type {
                    "MODERATOR" => badges.push("moderator".to_string()),
                    "OWNER" => badges.push("vip".to_string()),
                    _ => {}
                }
            } else if badge.get("customThumbnail").is_some() {
                badges.push("subscriber".to_string());
            }
        }
    }
    badges
}

pub fn parse_live_chat_response(json: &Value) -> (Vec<ChatMessage>, Option<String>, Option<u64>) {
    let cont_root = &json["continuationContents"]["liveChatContinuation"];
    let mut messages = Vec::new();

    if let Some(actions) = cont_root.get("actions").and_then(|v| v.as_array()) {
        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        for action in actions {
            let item = &action["addChatItemAction"]["item"];
            let renderer = if item.get("liveChatTextMessageRenderer").is_some() {
                &item["liveChatTextMessageRenderer"]
            } else if item.get("liveChatPaidMessageRenderer").is_some() {
                &item["liveChatPaidMessageRenderer"]
            } else {
                continue;
            };

            let username = renderer["authorName"]["simpleText"]
                .as_str()
                .unwrap_or("YouTubeUser")
                .to_string();

            let (raw_text, emotes) = extract_runs_and_emotes(&renderer["message"]);
            let message_text = raw_text.trim().to_string();
            if message_text.is_empty() {
                continue;
            }

            let id = renderer["id"]
                .as_str()
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .unwrap_or_else(|| Uuid::new_v4().to_string());

            let timestamp = renderer["timestampUsec"]
                .as_str()
                .and_then(|s| s.parse::<u64>().ok())
                .map(|usec| usec / 1000)
                .unwrap_or(now_ms);

            let badges = extract_badges(renderer);
            let color = pick_user_color(&username);
            let avatar_url = renderer["authorPhoto"]["thumbnails"]
                .as_array()
                .and_then(|arr| arr.last())
                .and_then(|t| t.get("url"))
                .and_then(|u| u.as_str())
                .filter(|u| u.starts_with("https://"))
                .map(|u| u.to_string());

            messages.push(ChatMessage {
                id,
                username,
                message: message_text,
                badges,
                color,
                platform: ChatPlatform::Youtube,
                timestamp,
                avatar_url,
                emotes,
            });
        }
    }

    let mut next_continuation = None;
    let mut timeout_ms = None;

    if let Some(conts) = cont_root.get("continuations").and_then(|v| v.as_array()) {
        for c in conts {
            if let Some(data) = c
                .get("invalidationContinuationData")
                .or_else(|| c.get("timedContinuationData"))
            {
                if let Some(token) = data.get("continuation").and_then(|v| v.as_str()) {
                    next_continuation = Some(token.to_string());
                }
                if let Some(ms) = data.get("timeoutMs").and_then(|v| v.as_u64()) {
                    timeout_ms = Some(ms);
                }
                break;
            }
        }
    }

    (messages, next_continuation, timeout_ms)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_watch_url_from_video_id_and_handle() {
        assert_eq!(
            build_youtube_watch_url("kb7_zAYz5U8").unwrap(),
            "https://www.youtube.com/watch?v=kb7_zAYz5U8"
        );
        assert_eq!(
            build_youtube_watch_url("@lofi").unwrap(),
            "https://www.youtube.com/@lofi/live"
        );
    }

    #[test]
    fn extracts_live_chat_messages_from_innertube_payload() {
        let sample = json!({
            "continuationContents": {
                "liveChatContinuation": {
                    "continuations": [{
                        "timedContinuationData": {
                            "timeoutMs": 1800,
                            "continuation": "NEXT_TOKEN_123"
                        }
                    }],
                    "actions": [{
                        "addChatItemAction": {
                            "item": {
                                "liveChatTextMessageRenderer": {
                                    "id": "yt-msg-1",
                                    "timestampUsec": "1730000000000000",
                                    "authorName": { "simpleText": "BudiYT" },
                                    "authorPhoto": {
                                        "thumbnails": [
                                            { "url": "https://yt3.ggpht.com/avatar-64.jpg" }
                                        ]
                                    },
                                    "authorBadges": [{
                                        "liveChatAuthorBadgeRenderer": {
                                            "icon": { "iconType": "MODERATOR" }
                                        }
                                    }],
                                    "message": {
                                        "runs": [
                                            { "text": "Halo live YouTube! " },
                                            {
                                                "emoji": {
                                                    "emojiId": "😂",
                                                    "shortcuts": [":face_with_tears_of_joy:"]
                                                }
                                            },
                                            { "text": " " },
                                            {
                                                "emoji": {
                                                    "emojiId": "UC123/custom1",
                                                    "isCustomEmoji": true,
                                                    "shortcuts": [":yt_wave:"],
                                                    "image": {
                                                        "thumbnails": [
                                                            { "url": "https://yt3.ggpht.com/wave.png" }
                                                        ]
                                                    }
                                                }
                                            }
                                        ]
                                    }
                                }
                            }
                        }
                    }]
                }
            }
        });

        let (msgs, next_cont, wait) = parse_live_chat_response(&sample);
        assert_eq!(msgs.len(), 1);
        assert_eq!(msgs[0].id, "yt-msg-1");
        assert_eq!(msgs[0].username, "BudiYT");
        assert_eq!(msgs[0].message, "Halo live YouTube! 😂 :yt_wave:");
        assert_eq!(msgs[0].emotes.len(), 1);
        assert_eq!(msgs[0].emotes[0].code, ":yt_wave:");
        assert_eq!(msgs[0].emotes[0].url, "https://yt3.ggpht.com/wave.png");
        assert_eq!(
            msgs[0].avatar_url.as_deref(),
            Some("https://yt3.ggpht.com/avatar-64.jpg")
        );
        assert_eq!(msgs[0].badges, vec!["moderator"]);
        assert_eq!(msgs[0].platform, ChatPlatform::Youtube);
        assert_eq!(next_cont.as_deref(), Some("NEXT_TOKEN_123"));
        assert_eq!(wait, Some(1800));
    }
}

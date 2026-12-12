pub mod chat;
pub mod config;
pub mod overlay_window;
pub mod server;

use std::sync::Arc;
use tauri::State;
use tokio::sync::{broadcast, Mutex, RwLock};

use crate::chat::{
    tiktok::TikTokChatAdapter, twitch::TwitchChatAdapter, youtube::YouTubeChatAdapter,
    ChatAdapter, ChatConnectionStatus, ChatPlatform,
};
use crate::config::{BROADCAST_CHANNEL_CAPACITY, DEFAULT_SERVER_PORT, ServerEvent};
use crate::server::ServerManager;

pub struct ActiveChatConnection {
    pub adapter: Box<dyn ChatAdapter>,
    pub platform: ChatPlatform,
    pub channel: String,
}

pub struct AppState {
    pub tx: broadcast::Sender<ServerEvent>,
    pub latest_theme: Arc<RwLock<Option<serde_json::Value>>>,
    pub server_manager: Arc<ServerManager>,
    pub active_chat: Arc<Mutex<Option<ActiveChatConnection>>>,
}

#[tauri::command]
fn get_server_port(state: State<'_, AppState>) -> u16 {
    state.server_manager.current_port()
}

#[tauri::command]
async fn change_server_port(port: u16, state: State<'_, AppState>) -> Result<u16, String> {
    state.server_manager.restart_on_port(port).await
}

#[tauri::command]
async fn update_theme_config(
    config: serde_json::Value,
    state: State<'_, AppState>,
) -> Result<(), String> {
    {
        let mut guard = state.latest_theme.write().await;
        *guard = Some(config.clone());
    }
    let _ = state.tx.send(ServerEvent::ThemeConfig(config));
    Ok(())
}

#[tauri::command]
async fn connect_chat_platform(
    platform: ChatPlatform,
    channel: String,
    state: State<'_, AppState>,
) -> Result<ChatConnectionStatus, String> {
    let mut guard = state.active_chat.lock().await;
    if let Some(mut existing) = guard.take() {
        let _ = existing.adapter.disconnect().await;
    }

    let mut adapter: Box<dyn ChatAdapter> = match platform {
        ChatPlatform::Twitch => Box::new(TwitchChatAdapter::new(state.tx.clone())),
        ChatPlatform::Youtube => Box::new(YouTubeChatAdapter::new(state.tx.clone())),
        ChatPlatform::Tiktok => Box::new(TikTokChatAdapter::new(state.tx.clone())),
    };

    let clean_channel = channel.trim().trim_start_matches('#').to_string();
    adapter.connect(clean_channel.clone()).await?;

    *guard = Some(ActiveChatConnection {
        adapter,
        platform: platform.clone(),
        channel: clean_channel.clone(),
    });

    Ok(ChatConnectionStatus {
        connected: true,
        platform: Some(platform),
        channel: Some(clean_channel),
    })
}

#[tauri::command]
async fn disconnect_chat_platform(
    state: State<'_, AppState>,
) -> Result<ChatConnectionStatus, String> {
    let mut guard = state.active_chat.lock().await;
    if let Some(mut existing) = guard.take() {
        existing.adapter.disconnect().await?;
    }
    Ok(ChatConnectionStatus {
        connected: false,
        platform: None,
        channel: None,
    })
}

#[tauri::command]
async fn get_chat_connection_status(state: State<'_, AppState>) -> Result<ChatConnectionStatus, String> {
    let guard = state.active_chat.lock().await;
    if let Some(active) = guard.as_ref() {
        Ok(ChatConnectionStatus {
            connected: true,
            platform: Some(active.platform.clone()),
            channel: Some(active.channel.clone()),
        })
    } else {
        Ok(ChatConnectionStatus {
            connected: false,
            platform: None,
            channel: None,
        })
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let (tx, _rx) = broadcast::channel::<ServerEvent>(BROADCAST_CHANNEL_CAPACITY);
    let latest_theme = Arc::new(RwLock::new(None));
    let server_manager = Arc::new(ServerManager::new(
        tx.clone(),
        latest_theme.clone(),
        DEFAULT_SERVER_PORT,
    ));
    let server_manager_setup = server_manager.clone();

    tauri::Builder::default()
        .manage(AppState {
            tx,
            latest_theme,
            server_manager,
            active_chat: Arc::new(Mutex::new(None)),
        })
        .setup(move |_app| {
            tauri::async_runtime::spawn(async move {
                match server_manager_setup
                    .start_with_fallback(DEFAULT_SERVER_PORT)
                    .await
                {
                    Ok(bound_port) => {
                        println!(
                            "[StreamBubble] Local server aktif di http://localhost:{}/overlay (WS: ws://localhost:{}/ws)",
                            bound_port, bound_port
                        );
                    }
                    Err(err) => {
                        eprintln!("[StreamBubble] {}", err);
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            chat::mock::send_mock_message,
            get_server_port,
            change_server_port,
            update_theme_config,
            overlay_window::open_floating_overlay,
            overlay_window::close_floating_overlay,
            overlay_window::is_floating_overlay_open,
            overlay_window::toggle_click_through,
            connect_chat_platform,
            disconnect_chat_platform,
            get_chat_connection_status,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

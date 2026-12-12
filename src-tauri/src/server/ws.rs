use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    response::IntoResponse,
};
use futures_util::{SinkExt, StreamExt};
use tokio::sync::broadcast::error::RecvError;

use crate::config::ServerEvent;
use crate::server::AxumState;

pub async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AxumState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_socket(socket, state))
}

async fn handle_socket(socket: WebSocket, state: AxumState) {
    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.tx.subscribe();

    // Immediately push latest theme config to newly connected overlay clients
    let initial_theme = state.latest_theme.read().await.clone();

    // Forward broadcast channel events to this WebSocket client
    let mut send_task = tokio::spawn(async move {
        if let Some(theme) = initial_theme {
            if let Ok(json) = serde_json::to_string(&ServerEvent::ThemeConfig(theme)) {
                if sender.send(Message::Text(json)).await.is_err() {
                    return;
                }
            }
        }

        loop {
            match rx.recv().await {
                Ok(event) => {
                    if let Ok(json) = serde_json::to_string(&event) {
                        if sender.send(Message::Text(json)).await.is_err() {
                            break;
                        }
                    }
                }
                Err(RecvError::Lagged(_)) => {
                    // Client was slow; continue receiving latest messages without disconnecting
                    continue;
                }
                Err(RecvError::Closed) => break,
            }
        }
    });

    // Drain incoming client messages (ping/pong/close) so the connection closes cleanly
    let mut recv_task = tokio::spawn(async move {
        while let Some(Ok(msg)) = receiver.next().await {
            if matches!(msg, Message::Close(_)) {
                break;
            }
        }
    });

    tokio::select! {
        _ = (&mut send_task) => recv_task.abort(),
        _ = (&mut recv_task) => send_task.abort(),
    }
}

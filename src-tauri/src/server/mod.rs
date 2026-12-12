pub mod http;
pub mod ws;

use std::net::SocketAddr;
use std::sync::{
    atomic::{AtomicU16, Ordering},
    Arc,
};
use tokio::net::TcpListener;
use tokio::sync::{broadcast, oneshot, Mutex, RwLock};

use crate::config::{MAX_PORT_FALLBACK_ATTEMPTS, ServerEvent};

#[derive(Clone)]
pub struct AxumState {
    pub tx: broadcast::Sender<ServerEvent>,
    pub active_port: Arc<AtomicU16>,
    pub latest_theme: Arc<RwLock<Option<serde_json::Value>>>,
}

pub struct ServerManager {
    tx: broadcast::Sender<ServerEvent>,
    active_port: Arc<AtomicU16>,
    latest_theme: Arc<RwLock<Option<serde_json::Value>>>,
    shutdown_tx: Arc<Mutex<Option<oneshot::Sender<()>>>>,
}

impl ServerManager {
    pub fn new(
        tx: broadcast::Sender<ServerEvent>,
        latest_theme: Arc<RwLock<Option<serde_json::Value>>>,
        initial_port: u16,
    ) -> Self {
        Self {
            tx,
            active_port: Arc::new(AtomicU16::new(initial_port)),
            latest_theme,
            shutdown_tx: Arc::new(Mutex::new(None)),
        }
    }

    pub fn current_port(&self) -> u16 {
        self.active_port.load(Ordering::Relaxed)
    }

    /// Starts the local Axum HTTP/WS server with automatic port fallback if `preferred_port` is occupied.
    pub async fn start_with_fallback(&self, preferred_port: u16) -> Result<u16, String> {
        let mut last_err = String::new();

        for offset in 0..MAX_PORT_FALLBACK_ATTEMPTS {
            let candidate = preferred_port.saturating_add(offset);
            let addr = SocketAddr::from(([127, 0, 0, 1], candidate));
            match TcpListener::bind(addr).await {
                Ok(listener) => {
                    self.spawn_listener(listener, candidate).await;
                    return Ok(candidate);
                }
                Err(err) => {
                    last_err = format!("Port {} tidak tersedia: {}", candidate, err);
                }
            }
        }

        Err(format!(
            "Gagal menjalankan server lokal setelah {} percobaan. Error terakhir: {}",
            MAX_PORT_FALLBACK_ATTEMPTS, last_err
        ))
    }

    /// Gracefully switches the local server to a specific port requested by the user.
    pub async fn restart_on_port(&self, new_port: u16) -> Result<u16, String> {
        if new_port < 1024 {
            return Err("Gunakan port antara 1024 sampai 65535.".to_string());
        }

        if self.current_port() == new_port {
            return Ok(new_port);
        }

        let addr = SocketAddr::from(([127, 0, 0, 1], new_port));
        let listener = TcpListener::bind(addr)
            .await
            .map_err(|e| format!("Port {} sedang digunakan atau tidak dapat di-bind: {}", new_port, e))?;

        self.spawn_listener(listener, new_port).await;
        Ok(new_port)
    }

    async fn spawn_listener(&self, listener: TcpListener, port: u16) {
        // Gracefully stop previous server instance if running
        let mut guard = self.shutdown_tx.lock().await;
        if let Some(old_tx) = guard.take() {
            let _ = old_tx.send(());
        }

        let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();
        *guard = Some(shutdown_tx);
        drop(guard);

        self.active_port.store(port, Ordering::Relaxed);

        let axum_state = AxumState {
            tx: self.tx.clone(),
            active_port: self.active_port.clone(),
            latest_theme: self.latest_theme.clone(),
        };
        let app = http::build_router(axum_state);

        tokio::spawn(async move {
            let server = axum::serve(listener, app).with_graceful_shutdown(async {
                let _ = shutdown_rx.await;
            });

            if let Err(err) = server.await {
                eprintln!("[StreamBubble Server] Error: {}", err);
            }
        });
    }
}

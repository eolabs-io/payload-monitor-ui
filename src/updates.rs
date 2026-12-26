//! Tells open pages at once that there is news from a board.
//!
//! It reaches the pages opened at this copy of the app. If another copy took the upload, a page finds the news at its
//! next regular refresh.

use laravel::container::singleton;
use laravel::db;
use tokio::sync::broadcast::error::RecvError;
use tokio::sync::broadcast::{self, Receiver, Sender};

/// A page that is further behind than this is told once.
const MOST_WAITING: usize = 64;

/// The names of boards with news.
pub struct Updates(Sender<String>);

#[singleton]
async fn updates() -> laravel::Result<Updates> {
    Ok(Updates(broadcast::channel(MOST_WAITING).0))
}

impl Updates {
    /// Listens to one board, or to all.
    pub fn listen(&self, device: Option<String>) -> Listener {
        Listener {
            news: self.0.subscribe(),
            device,
        }
    }
}

pub struct Listener {
    news: Receiver<String>,
    device: Option<String>,
}

impl Listener {
    /// Waits for the next news. False means that there will be no more.
    pub async fn hear(&mut self) -> bool {
        loop {
            match self.news.recv().await {
                Ok(device) if self.device.as_ref().is_none_or(|wanted| *wanted == device) => return true,
                Ok(_) => {}
                // Something was missed, perhaps about this board...
                Err(RecvError::Lagged(_)) => return true,
                Err(RecvError::Closed) => return false,
            }
        }
    }
}

/// Call it with the change, inside the same transaction: pages hear of it once it is saved.
pub async fn announce(device: &str) -> laravel::Result<()> {
    let device = device.to_owned();
    db::after_commit(async move || {
        let updates = laravel::resolve::<Updates>().await?;
        // It fails when no page is open, which is fine.
        let _ = updates.0.send(device);
        Ok(())
    })
    .await
}

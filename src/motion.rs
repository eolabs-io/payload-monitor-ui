//! Passes a board's movements straight to the pages that show them, and stores nothing.
//!
//! Like the news in [`crate::updates`], they reach only the pages opened at this copy of the app.

use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, PoisonError};

use laravel::container::singleton;
use serde_json::Value;
use tokio::sync::watch::{self, Receiver, Sender};

type Boards = HashMap<String, Sender<Value>>;

/// The last movement of each board that a page has shown. A slow page misses some, but always gets the newest.
#[derive(Default)]
pub struct Motion(Mutex<Boards>);

#[singleton]
async fn motion() -> laravel::Result<Motion> {
    Ok(Motion::default())
}

impl Motion {
    /// From now on, for as long as the receiver is kept.
    pub fn watch(&self, device: &str) -> Receiver<Value> {
        self.boards()
            .entry(device.to_owned())
            .or_insert_with(|| watch::channel(Value::Null).0)
            .subscribe()
    }

    /// Whether any page shows this board. Otherwise it need not send its movements.
    pub fn is_watched(&self, device: &str) -> bool {
        self.boards()
            .get(device)
            .is_some_and(|pages| pages.receiver_count() > 0)
    }

    pub fn pass_on(&self, device: &str, readings: Value) {
        if let Some(pages) = self.boards().get(device) {
            // It fails when the last page has just left, which is fine.
            let _ = pages.send(readings);
        }
    }

    fn boards(&self) -> MutexGuard<'_, Boards> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

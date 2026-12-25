use laravel::model::model;
use laravel::time::Timestamp;
use serde_json::{Value, json};

use super::Command;

/// A board that misses this many calls is offline...
const MISSED_CALLS: i64 = 3;
/// ...but never sooner than this, however often it calls.
const MIN_SILENCE_S: i64 = 30;

#[model(route_key = "name")]
pub struct Device {
    pub id: i64,
    pub name: String,
    /// Changes at each power-up.
    pub boot: String,
    /// How the board was when last heard from. Older rows have none until the board calls again.
    pub status: Option<Value>,
    pub last_seen_at: Timestamp,
}

impl Device {
    /// The latest status as `GET /v1/status` lists it: offline if the board has gone quiet, as it cannot say so itself.
    pub async fn status_now(&self) -> laravel::Result<Option<Value>> {
        let Some(mut status) = self.status.clone() else {
            return Ok(None);
        };
        let seen_ms = self.last_seen_at.as_millisecond();
        let silence_ms = laravel::now().timestamp().as_millisecond() - seen_ms;
        if silence_ms > 1000 * self.longest_silence_s(&status).await? {
            status["state"] = json!("offline");
        }
        status["device"] = json!(self.name);
        status["seen_utc_ms"] = json!(seen_ms);

        Ok(Some(status))
    }

    /// It may have been told to call less often since it wrote this status.
    async fn longest_silence_s(&self, status: &Value) -> laravel::Result<i64> {
        let told = Command::waiting_settings(&self.name).await?.set_send_interval_s;
        let reported = status["send_interval_s"].as_i64().unwrap_or_default();

        Ok(MIN_SILENCE_S.max(MISSED_CALLS * reported.max(told.map_or(0, i64::from))))
    }
}

//! The contract in the firmware's `docs/api.md`, through real HTTP requests.

mod commands;
mod firmware;
mod keys;
mod motion;
mod samples;
mod status;

use app::testing::{ADMIN_KEY, DEVICE_KEY};
use laravel::testing::prelude::*;
use serde_json::Value;

pub const BOOT: &str = "8f3a21c4";

pub fn sample(number: u32) -> Value {
    json!({
        "id": format!("SF1-{BOOT}-{number}"),
        "utc_ms": 1_798_135_401_007_i64 + i64::from(number),
        "TT-101_degC": 23.437,
    })
}

pub fn board_status() -> Value {
    json!({
        "state": "ok", "problems": [], "network": "wired", "uptime_s": 61, "clock_age_s": 42,
        "waiting": 1, "lost": 0, "sample_interval_s": 1, "send_interval_s": 10,
    })
}

pub fn upload(samples: Vec<Value>) -> Value {
    json!({ "device": "SF1", "boot": BOOT, "status": board_status(), "samples": samples, "done": [], "rejected": [] })
}

/// A copy of `object` with some of its values changed.
pub fn with(object: &Value, changes: Value) -> Value {
    let mut changed = object.clone();
    for (name, value) in changes.as_object().unwrap() {
        changed[name] = value.clone();
    }
    changed
}

/// Sends an upload that must be accepted and returns the commands in the reply.
pub async fn send(app: &Application, upload: Value) -> Vec<Value> {
    let reply = app.post("/v1/samples").token(DEVICE_KEY).json(upload).await;
    let reply: Value = reply.assert_ok().json();
    reply["commands"].as_array().unwrap().clone()
}

/// Queues a command for `SF1` and returns its id.
pub async fn command(app: &Application, actions: Value) -> String {
    let body = with(&actions, json!({ "device": "SF1" }));
    let reply: Value = app
        .post("/v1/commands")
        .token(ADMIN_KEY)
        .json(body)
        .await
        .assert_ok()
        .json();
    reply["id"].as_str().unwrap().to_owned()
}

pub async fn list(app: &Application, address: &str) -> Vec<Value> {
    let reply: Value = app.get(address).token(ADMIN_KEY).await.assert_ok().json();
    let name = match address.split('?').next() {
        Some("/v1/samples") => "samples",
        Some("/v1/status") => "devices",
        _ => "commands",
    };
    reply[name].as_array().unwrap().clone()
}

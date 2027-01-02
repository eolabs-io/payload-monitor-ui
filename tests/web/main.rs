//! What a person can do in the browser.

mod dashboard;
mod design;
mod device_commands;
mod guests;
mod instruments;
mod login;
mod motion;
mod overview;
mod readiness;
mod updates;
mod users;

use app::testing::{ADMIN_KEY, DEVICE_KEY};
use axum::body::Body;
use axum::http::Request;
use laravel::testing::prelude::*;
use serde_json::Value;
use tower::ServiceExt;

/// 2026-12-24 18:00:00 UTC, when every test here takes place.
pub const NOW_MS: i64 = 1_798_135_200_000;

/// Sets the clock and sends one reading from `device`, taken `age_s` seconds ago.
pub async fn receive(app: &Application, device: &str, number: u32, age_s: i64) {
    send(app, message(device, number, age_s)).await;
}

pub async fn receive_with_firmware(app: &Application, device: &str, version: &str) {
    let mut message = message(device, 1, 0);
    message["firmware"] = json!({ "version": version, "on_trial": false, "problem": null });
    send(app, message).await;
}

/// Releases a file with nothing in it but its version.
pub async fn release(app: &Application, version: &str) {
    let numbers: Vec<u8> = version.split('.').map(|number| number.parse().unwrap()).collect();
    let mut file = vec![0; 100];
    file[..4].copy_from_slice(&[0x3d, 0xb8, 0xf3, 0x96]);
    file[20..23].copy_from_slice(&numbers);
    app.post("/v1/firmware")
        .token(ADMIN_KEY)
        .header("content-type", "application/octet-stream")
        .body(file)
        .await
        .assert_ok();
}

/// Opens an event stream as a page does, without waiting for its end.
pub async fn listen(app: &Application, address: &str) -> Body {
    let request = Request::get(address).body(Body::empty()).unwrap();
    let response = app.clone().into_router().oneshot(request).await.unwrap();
    assert_eq!(response.status(), 200);
    assert_eq!(response.headers()["content-type"], "text/event-stream");
    response.into_body()
}

fn message(device: &str, number: u32, age_s: i64) -> Value {
    let reading = json!({
        "id": format!("{device}-8f3a21c4-{number}"),
        "utc_ms": NOW_MS - age_s * 1000,
        "TT-101_degC": f64::from(number),
    });
    let status = json!({
        "state": "degraded", "problems": ["XT-107"], "network": "wired", "uptime_s": 61, "clock_age_s": null,
        "waiting": 1, "lost": 0, "sample_interval_s": 1, "send_interval_s": 10,
    });
    json!({ "device": device, "boot": "8f3a21c4", "status": status, "samples": [reading], "done": [], "rejected": [] })
}

async fn send(app: &Application, upload: Value) {
    app.travel_to(laravel::time::Timestamp::from_millisecond(NOW_MS).unwrap());
    app.post("/v1/samples").token(DEVICE_KEY).json(upload).await.assert_ok();
}

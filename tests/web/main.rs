//! What a person can do in the browser.

mod dashboard;
mod design;
mod device_commands;
mod guests;
mod instruments;
mod login;
mod overview;
mod readiness;
mod updates;
mod users;

use app::testing::DEVICE_KEY;
use laravel::testing::prelude::*;

/// 2026-12-24 18:00:00 UTC, when every test here takes place.
pub const NOW_MS: i64 = 1_798_135_200_000;

/// Sets the clock and sends one reading from `device`, taken `age_s` seconds ago.
pub async fn receive(app: &Application, device: &str, number: u32, age_s: i64) {
    let reading = json!({
        "id": format!("{device}-8f3a21c4-{number}"),
        "utc_ms": NOW_MS - age_s * 1000,
        "TT-101_degC": f64::from(number),
    });
    let status = json!({
        "state": "degraded", "problems": ["XT-107"], "network": "wired", "uptime_s": 61, "clock_age_s": null,
        "waiting": 1, "lost": 0, "sample_interval_s": 1, "send_interval_s": 10,
    });
    let upload = json!({ "device": device, "boot": "8f3a21c4", "status": status, "samples": [reading], "done": [], "rejected": [] });
    app.travel_to(laravel::time::Timestamp::from_millisecond(NOW_MS).unwrap());
    app.post("/v1/samples").token(DEVICE_KEY).json(upload).await.assert_ok();
}

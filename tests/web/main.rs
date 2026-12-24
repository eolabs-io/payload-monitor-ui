//! What a person can do in the browser.

mod dashboard;
mod device_commands;
mod login;
mod overview;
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
    let upload = json!({ "device": device, "boot": "8f3a21c4", "samples": [reading], "done": [], "rejected": [] });
    app.travel_to(laravel::time::Timestamp::from_millisecond(NOW_MS).unwrap());
    app.post("/v1/samples").token(DEVICE_KEY).json(upload).await.assert_ok();
}

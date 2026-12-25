use laravel::testing::prelude::*;
use serde_json::Value;

use crate::{board_status, command, list, send, upload, with};

const START_MS: i64 = 1_798_135_200_000;

async fn send_at(app: &Application, elapsed_ms: i64, changes: Value) {
    travel(app, elapsed_ms);
    send(app, with(&upload(vec![]), changes)).await;
}

async fn state_at(app: &Application, elapsed_ms: i64) -> Value {
    travel(app, elapsed_ms);
    list(app, "/v1/status").await[0]["state"].clone()
}

fn travel(app: &Application, elapsed_ms: i64) {
    app.travel_to(laravel::time::Timestamp::from_millisecond(START_MS + elapsed_ms).unwrap());
}

#[laravel::test]
async fn shows_the_latest_status_of_each_board(app: Application) {
    let poorly = with(
        &board_status(),
        json!({ "state": "degraded", "problems": ["XT-107"], "clock_age_s": null }),
    );
    send_at(&app, 0, json!({ "device": "SF2" })).await;
    send_at(&app, 1_000, json!({})).await;
    send_at(&app, 10_500, json!({ "status": poorly })).await;

    assert_eq!(
        list(&app, "/v1/status").await,
        [
            with(&poorly, json!({ "device": "SF1", "seen_utc_ms": START_MS + 10_500 })),
            with(&board_status(), json!({ "device": "SF2", "seen_utc_ms": START_MS })),
        ]
    );
}

#[laravel::test]
async fn a_silent_board_is_offline_until_it_calls_again(app: Application) {
    let poorly = with(&board_status(), json!({ "state": "degraded", "send_interval_s": 20 }));
    send_at(&app, 0, json!({ "status": poorly })).await;

    assert_eq!(state_at(&app, 60_000).await, "degraded");
    assert_eq!(state_at(&app, 60_001).await, "offline");
    send_at(&app, 70_000, json!({})).await;
    assert_eq!(state_at(&app, 71_000).await, "ok");
}

#[laravel::test]
async fn a_fast_board_gets_30_seconds(app: Application) {
    let fast = with(&board_status(), json!({ "send_interval_s": 1 }));
    send_at(&app, 0, json!({ "status": fast })).await;

    assert_eq!(state_at(&app, 30_000).await, "ok");
    assert_eq!(state_at(&app, 30_001).await, "offline");
}

#[laravel::test]
async fn a_board_told_to_call_less_often_is_not_offline(app: Application) {
    command(&app, json!({ "set_send_interval_s": 600 })).await;
    send_at(&app, 0, json!({})).await;

    assert_eq!(state_at(&app, 1_800_000).await, "ok");
    assert_eq!(state_at(&app, 1_800_001).await, "offline");
}

#[laravel::test]
async fn a_command_the_board_has_answered_no_longer_counts(app: Application) {
    let id = command(&app, json!({ "set_send_interval_s": 600 })).await;
    send_at(&app, 0, json!({ "rejected": [id] })).await;

    assert_eq!(state_at(&app, 30_001).await, "offline");
}

#[laravel::test]
async fn a_board_last_heard_from_before_there_was_a_status_is_left_out(app: Application) -> laravel::Result<()> {
    laravel::db::table("devices")
        .insert(laravel::db::values! { name: "SF1", boot: "8f3a21c4", last_seen_at: laravel::now() })
        .await?;

    assert!(list(&app, "/v1/status").await.is_empty());
    Ok(())
}

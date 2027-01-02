use app::testing::{ADMIN_KEY, DEVICE_KEY};
use laravel::testing::prelude::*;

use crate::{list, upload};

#[laravel::test]
async fn a_movement_is_not_stored(app: Application) {
    app.post("/v1/motion")
        .token(DEVICE_KEY)
        .json(json!({ "device": "SF1", "VT-105X_m/s2": 0.118, "ST-106X_deg/s": null }))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "watched": false }));

    assert!(list(&app, "/v1/samples").await.is_empty());
    assert!(list(&app, "/v1/status").await.is_empty());
}

#[laravel::test]
async fn only_a_board_may_send_movements(app: Application) {
    let movement = json!({ "device": "SF1", "VT-105X_m/s2": 0.118 });
    app.post("/v1/motion").json(movement.clone()).await.assert_status(401);
    app.post("/v1/motion")
        .token(ADMIN_KEY)
        .json(movement)
        .await
        .assert_status(401);
}

#[laravel::test]
async fn refuses_what_is_not_a_movement(app: Application) {
    for bad in [
        json!([]),
        json!({ "VT-105X_m/s2": 1 }),
        json!({ "device": "S F", "VT-105X_m/s2": 1 }),
        json!({ "device": "SF1", "VT-105X_m/s2": "1" }),
        json!({ "device": "SF1", "VT-105X_m/s2": 1e301 }),
    ] {
        app.post("/v1/motion")
            .token(DEVICE_KEY)
            .json(bad)
            .await
            .assert_status(400);
    }
}

/// With its usual messages a board learns when to begin.
#[laravel::test]
async fn the_reply_to_readings_says_whether_someone_watches(app: Application) {
    app.post("/v1/samples")
        .token(DEVICE_KEY)
        .json(upload(vec![]))
        .await
        .assert_exact_json(json!({ "saved": 0, "commands": [], "watched": false }));
}

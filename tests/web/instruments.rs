use laravel::testing::prelude::*;

use crate::{NOW_MS, receive};

#[laravel::test]
async fn the_instruments_open_without_boards(app: Application) {
    let page = app.get("/instruments").await.assert_ok().assert_inertia();

    page.component("Instruments")
        .equals("device", json!(null))
        .equals("latest", json!(null))
        .equals("status", json!(null))
        .equals("day_highs", json!({}));
}

#[laravel::test]
async fn the_instruments_show_the_device_asked_for(app: Application) {
    receive(&app, "SF1", 3, 2).await;
    receive(&app, "SF2", 7, 1).await;

    let page = app.get("/instruments?device=SF2").await.assert_inertia();
    page.equals("device", "SF2")
        .equals("latest.TT-101_degC", 7.0)
        .equals("status.device", "SF2")
        .equals("now_ms", NOW_MS)
        .has_count("devices", 2);

    app.get("/instruments?device=SF9").await.assert_status(404);
}

#[laravel::test]
async fn day_highs_are_the_highest_measurements_of_the_last_24_hours(app: Application) {
    // The highest of all is too old to count.
    for (number, age_s) in [(9, 90_000), (4, 80_000), (6, 40_000), (5, 0)] {
        receive(&app, "SF1", number, age_s).await;
    }

    let page = app.get("/instruments").await.assert_inertia();
    page.equals("day_highs", json!({ "TT-101_degC": 6.0 }));
}

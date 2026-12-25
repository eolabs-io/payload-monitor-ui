use app::models::User;
use laravel::testing::prelude::*;

use crate::{NOW_MS, receive};

#[laravel::test]
async fn guests_cannot_see_the_overview(app: Application) {
    app.get("/").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn an_overview_without_boards_still_opens(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let page = app.get("/").acting_as(&user).await.assert_ok().assert_inertia();
    page.component("Overview")
        .has_count("devices", 0)
        .equals("device", json!(null))
        .equals("latest", json!(null))
        .equals("status", json!(null));
    Ok(())
}

#[laravel::test]
async fn the_overview_shows_the_latest_values_of_the_device_asked_for(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 3, 2).await;
    receive(&app, "SF2", 6, 9).await;
    receive(&app, "SF2", 7, 1).await;

    let first = app.get("/").acting_as(&user).await.assert_inertia();
    first.equals("device", "SF1").equals("latest.TT-101_degC", 3.0);

    let asked = app.get("/?device=SF2").acting_as(&user).await.assert_inertia();
    asked
        .equals("device", "SF2")
        .equals("latest.TT-101_degC", 7.0)
        .equals("latest.utc_ms", NOW_MS - 1000)
        .equals("now_ms", NOW_MS)
        .equals("status.device", "SF2")
        .equals("status.state", "degraded")
        .equals("status.problems", json!(["XT-107"]))
        .equals("devices.1", json!({ "name": "SF2", "last_seen_ms": NOW_MS }));

    app.travel_to(laravel::time::Timestamp::from_millisecond(NOW_MS + 30_001).unwrap());
    let silent = app.get("/").acting_as(&user).await.assert_inertia();
    silent.equals("status.device", "SF1").equals("status.state", "offline");

    app.get("/?device=SF9").acting_as(&user).await.assert_status(404);
    Ok(())
}

use app::models::User;
use laravel::testing::prelude::*;
use serde_json::Value;

use crate::{NOW_MS, receive};

#[laravel::test]
async fn guests_are_sent_to_the_login_page(app: Application) {
    app.get("/readings").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn an_empty_dashboard_says_so(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/readings")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard")
        .has_count("devices", 0)
        .equals("device", json!(null));
    Ok(())
}

#[laravel::test]
async fn shows_the_device_heard_from_first_in_the_alphabet(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF2", 7, 1).await;
    receive(&app, "SF1", 3, 2).await;

    app.get("/readings")
        .acting_as(&user)
        .await
        .assert_inertia()
        .equals(
            "devices",
            json!([{ "name": "SF1", "last_seen_ms": NOW_MS }, { "name": "SF2", "last_seen_ms": NOW_MS }]),
        )
        .equals("device", "SF1")
        .equals("now_ms", NOW_MS)
        .equals("latest.TT-101_degC", 3.0)
        .equals("range", "hour")
        .equals("from_ms", NOW_MS - 3_600_000)
        .has_count("readings", 1)
        .missing("commands");
    Ok(())
}

#[laravel::test]
async fn shows_the_device_asked_for(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 3, 2).await;
    receive(&app, "SF2", 7, 1).await;

    let page = app.get("/readings?device=SF2").acting_as(&user).await.assert_inertia();
    page.equals("device", "SF2").equals("latest.TT-101_degC", 7.0);
    app.get("/readings?device=SF9")
        .acting_as(&user)
        .await
        .assert_status(404);
    Ok(())
}

#[laravel::test]
async fn a_range_shows_only_its_own_readings_oldest_first(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    for (number, age_s) in [(5, 0), (4, 299), (3, 301), (2, 90_000), (1, 700_000)] {
        receive(&app, "SF1", number, age_s).await;
    }

    for (range, expected) in [
        ("five_minutes", vec![4.0, 5.0]),
        ("hour", vec![3.0, 4.0, 5.0]),
        ("day", vec![3.0, 5.0]),
        ("week", vec![2.0, 3.0, 5.0]),
        ("nonsense", vec![3.0, 4.0, 5.0]),
    ] {
        app.get(format!("/readings?range={range}"))
            .acting_as(&user)
            .await
            .assert_inertia()
            .satisfies("readings", |readings: Vec<Value>| {
                let shown: Vec<_> = readings
                    .iter()
                    .map(|reading| reading["TT-101_degC"].as_f64().unwrap())
                    .collect();
                assert_eq!(shown, expected, "{range}");
                true
            });
    }
    Ok(())
}

#[laravel::test]
async fn keeps_the_latest_reading_when_it_is_older_than_the_range(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 1, 700_000).await;

    let page = app.get("/readings").acting_as(&user).await.assert_inertia();
    page.has_count("readings", 0).equals("latest.TT-101_degC", 1.0);
    Ok(())
}

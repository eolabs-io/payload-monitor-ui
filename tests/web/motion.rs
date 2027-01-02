//! Pages that show a board's movement get it as it happens.

use std::time::Duration;

use app::testing::DEVICE_KEY;
use axum::body::Body;
use http_body_util::BodyExt;
use laravel::testing::prelude::*;
use serde_json::Value;

use crate::{listen, receive};

/// What the page is sent within a moment.
async fn shown(stream: &mut Body) -> Option<String> {
    let event = tokio::time::timeout(Duration::from_millis(300), stream.frame())
        .await
        .ok()?;
    let event = event.unwrap().unwrap().into_data().unwrap();
    Some(String::from_utf8(event.to_vec()).unwrap())
}

/// Sends a movement and returns whether the board should go on.
async fn moves(app: &Application, device: &str, x: f64) -> bool {
    let reply: Value = app
        .post("/v1/motion")
        .token(DEVICE_KEY)
        .json(json!({ "device": device, "VT-105X_m/s2": x }))
        .await
        .assert_ok()
        .json();
    reply["watched"].as_bool().unwrap()
}

#[laravel::test]
async fn a_movement_reaches_the_pages_of_its_board(app: Application) {
    receive(&app, "SF1", 1, 0).await;
    receive(&app, "SF2", 1, 0).await;
    let mut own = listen(&app, "/motion?device=SF1").await;
    let mut other = listen(&app, "/motion?device=SF2").await;

    assert!(moves(&app, "SF1", 1.5).await);

    let event = "event: update\ndata: {\"VT-105X_m/s2\":1.5}\n\n";
    assert_eq!(shown(&mut own).await.as_deref(), Some(event));
    assert_eq!(shown(&mut other).await, None);
}

#[laravel::test]
async fn a_slow_page_skips_to_the_newest_movement(app: Application) {
    receive(&app, "SF1", 1, 0).await;
    let mut page = listen(&app, "/motion?device=SF1").await;

    for x in [1.0, 2.0, 3.0] {
        moves(&app, "SF1", x).await;
    }

    let mut last = None;
    while let Some(event) = shown(&mut page).await {
        last = Some(event);
    }
    assert!(last.unwrap().contains("3.0"));
}

#[laravel::test]
async fn a_board_is_watched_only_while_a_page_shows_it(app: Application) {
    receive(&app, "SF1", 1, 0).await;
    assert!(!moves(&app, "SF1", 1.0).await);

    let mut page = listen(&app, "/motion?device=SF1").await;
    assert_eq!(shown(&mut page).await, None);
    assert!(moves(&app, "SF1", 2.0).await);
    assert!(!moves(&app, "SF2", 2.0).await);

    drop(page);
    tokio::time::sleep(Duration::from_millis(50)).await;
    assert!(!moves(&app, "SF1", 3.0).await);
}

#[laravel::test]
async fn there_is_nothing_to_watch_of_an_unknown_board(app: Application) {
    app.get("/motion").await.assert_not_found();
    app.get("/motion?device=SF1").await.assert_not_found();
}

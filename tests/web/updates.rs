//! Open pages hear of news from a board at once.

use std::time::Duration;

use app::updates::Updates;
use axum::body::Body;
use axum::http::Request;
use http_body_util::BodyExt;
use laravel::testing::prelude::*;
use tower::ServiceExt;

use crate::receive;

/// Opens the stream as a page does, without waiting for its end.
async fn listen(app: &Application, address: &str) -> Body {
    let request = Request::get(address).body(Body::empty()).unwrap();
    let response = app.clone().into_router().oneshot(request).await.unwrap();
    assert_eq!(response.status(), 200);
    assert_eq!(response.headers()["content-type"], "text/event-stream");
    response.into_body()
}

/// Whether there is news within a moment.
async fn hears_news(stream: &mut Body) -> bool {
    let Ok(news) = tokio::time::timeout(Duration::from_millis(300), stream.frame()).await else {
        return false;
    };
    let news = news.unwrap().unwrap().into_data().unwrap();
    assert!(news.starts_with(b"event: update\n"));
    true
}

#[laravel::test]
async fn an_upload_is_news_for_the_pages_of_its_board(app: Application) {
    let mut own = listen(&app, "/updates?device=SF1").await;
    let mut other = listen(&app, "/updates?device=SF2").await;
    let mut any = listen(&app, "/updates").await;
    assert!(!hears_news(&mut own).await);

    receive(&app, "SF1", 1, 0).await;

    assert!(hears_news(&mut own).await);
    assert!(hears_news(&mut any).await);
    assert!(!hears_news(&mut other).await);

    receive(&app, "SF1", 2, 0).await;
    assert!(hears_news(&mut own).await);
}

#[laravel::test]
async fn a_new_command_is_news_too(app: Application) {
    receive(&app, "SF1", 1, 0).await;
    let mut page = listen(&app, "/updates?device=SF1").await;

    app.post("/v1/commands")
        .token(app::testing::ADMIN_KEY)
        .json(json!({ "device": "SF1", "sample_now": true }))
        .await
        .assert_ok();

    assert!(hears_news(&mut page).await);
}

#[laravel::test]
async fn a_refused_upload_is_no_news(app: Application) {
    let mut page = listen(&app, "/updates").await;

    app.post("/v1/samples")
        .token(app::testing::DEVICE_KEY)
        .json(json!({ "device": "SF1" }))
        .await
        .assert_status(400);

    assert!(!hears_news(&mut page).await);
}

/// Its own news may be among what it missed.
#[laravel::test]
async fn a_page_that_fell_far_behind_is_told(app: Application) {
    let mut page = app.resolve::<Updates>().await.listen(Some("SF2".to_owned()));

    for number in 0..65 {
        receive(&app, "SF1", number, 0).await;
    }

    let heard = tokio::time::timeout(Duration::from_millis(300), page.hear()).await;
    assert_eq!(heard, Ok(true));
}

use app::testing::{ADMIN_KEY, DEVICE_KEY};
use laravel::testing::prelude::*;
use serde_json::Value;

use crate::{BOOT, board_status, list, sample, send, upload, with};

#[laravel::test]
async fn saves_readings_as_they_were_sent(app: Application) {
    let reading = with(&sample(1), json!({ "MT-104_%RH": null, "VT-105X_m/s2": -0.049 }));

    app.post("/v1/samples")
        .token(DEVICE_KEY)
        .json(upload(vec![reading.clone()]))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "saved": 1, "commands": [], "watched": false }));

    let stored = list(&app, "/v1/samples").await;
    assert_eq!(stored[0].to_string(), reading.to_string());
}

#[laravel::test]
async fn saves_each_reading_once_but_counts_it_as_saved(app: Application) {
    send(&app, upload(vec![sample(1), sample(2)])).await;

    app.post("/v1/samples")
        .token(DEVICE_KEY)
        .json(upload(vec![sample(2), sample(3)]))
        .await
        .assert_exact_json(json!({ "saved": 2, "commands": [], "watched": false }));

    assert_eq!(list(&app, "/v1/samples").await, [sample(3), sample(2), sample(1)]);
}

/// Some databases take these two names for the same one.
#[laravel::test]
async fn names_differ_by_their_case(app: Application) {
    let small = with(&sample(1), json!({ "id": format!("sf1-{BOOT}-1") }));
    send(&app, upload(vec![sample(1)])).await;
    send(&app, with(&upload(vec![small.clone()]), json!({ "device": "sf1" }))).await;

    assert_eq!(list(&app, "/v1/samples").await, [small, sample(1)]);
    assert_eq!(list(&app, "/v1/status").await.len(), 2);
}

#[laravel::test]
async fn accepts_a_request_without_readings(app: Application) {
    app.post("/v1/samples")
        .token(DEVICE_KEY)
        .json(upload(vec![]))
        .await
        .assert_ok()
        .assert_exact_json(json!({ "saved": 0, "commands": [], "watched": false }));
}

#[laravel::test]
async fn accepts_json_whatever_the_content_type_says(app: Application) {
    for content_type in ["application/x-www-form-urlencoded", "text/plain"] {
        app.post("/v1/samples")
            .token(DEVICE_KEY)
            .header("content-type", content_type)
            .body(upload(vec![sample(1)]).to_string())
            .await
            .assert_ok();
    }
    assert_eq!(list(&app, "/v1/samples").await, [sample(1)]);
}

#[laravel::test]
async fn limits_how_many_readings_are_returned(app: Application) {
    send(&app, upload((0..100).map(sample).collect())).await;
    send(&app, upload(vec![sample(100)])).await;

    assert_eq!(list(&app, "/v1/samples").await.len(), 100);
    assert_eq!(list(&app, "/v1/samples?limit=2").await, [sample(100), sample(99)]);
    assert_eq!(list(&app, "/v1/samples?limit=1000").await.len(), 101);
    for bad in ["0", "1001", "-1", "x"] {
        app.get(format!("/v1/samples?limit={bad}"))
            .token(ADMIN_KEY)
            .await
            .assert_status(400);
    }
}

#[laravel::test]
async fn the_newest_reading_is_first_even_if_it_arrived_first(app: Application) {
    send(&app, upload(vec![sample(5)])).await;
    send(&app, upload(vec![sample(4)])).await;

    assert_eq!(list(&app, "/v1/samples").await, [sample(5), sample(4)]);
}

#[laravel::test]
async fn refuses_malformed_uploads_whole(app: Application) {
    let good = upload(vec![sample(1)]);
    let second = |changes: Value| upload(vec![sample(1), with(&sample(2), changes)]).to_string();
    let changed = |changes: Value| with(&good, changes).to_string();
    // No samples, whose ids would be refused as well...
    let without_samples = |changes: Value| with(&upload(vec![]), changes).to_string();
    let status = |changes: Value| without_samples(json!({ "status": with(&board_status(), changes) }));
    let bad_bodies = [
        ("empty", String::new()),
        ("not JSON", "{".into()),
        ("nested too deeply", "[".repeat(100_000)),
        ("huge number", good.to_string().replace("23.437", &"1".repeat(400))),
        ("infinite", good.to_string().replace("23.437", "1e999")),
        ("very large number", good.to_string().replace("23.437", "1e300")),
        ("not a number", good.to_string().replace("23.437", "NaN")),
        ("not an object", "[]".into()),
        (
            "no device",
            json!({ "boot": BOOT, "status": board_status(), "samples": [], "done": [], "rejected": [] }).to_string(),
        ),
        ("bad device", without_samples(json!({ "device": "SF 1" }))),
        ("empty device", without_samples(json!({ "device": "" }))),
        ("long device", without_samples(json!({ "device": "A".repeat(17) }))),
        ("device type", without_samples(json!({ "device": 1 }))),
        ("upper case boot", without_samples(json!({ "boot": "8F3A21C4" }))),
        ("short boot", without_samples(json!({ "boot": "8f3a21c" }))),
        ("boot type", without_samples(json!({ "boot": null }))),
        ("samples type", changed(json!({ "samples": {} }))),
        ("sample type", changed(json!({ "samples": [sample(1), 5] }))),
        ("too many", upload((0..101).map(sample).collect()).to_string()),
        ("id from another board", second(json!({ "id": "SF2-8f3a21c4-2" }))),
        ("id from another boot", second(json!({ "id": "SF1-00000000-2" }))),
        ("id without number", second(json!({ "id": "SF1-8f3a21c4-" }))),
        ("id with a sign", second(json!({ "id": "SF1-8f3a21c4-+2" }))),
        (
            "id with a long number",
            second(json!({ "id": "SF1-8f3a21c4-12345678901" })),
        ),
        ("id type", second(json!({ "id": 2 }))),
        (
            "no time",
            upload(vec![sample(1), json!({ "id": "SF1-8f3a21c4-2" })]).to_string(),
        ),
        ("time type", second(json!({ "utc_ms": 1.5 }))),
        ("time true", second(json!({ "utc_ms": true }))),
        ("negative time", second(json!({ "utc_ms": -1 }))),
        ("time too big", second(json!({ "utc_ms": 1_u64 << 63 }))),
        ("text reading", second(json!({ "PT-103_bar": "1" }))),
        ("true reading", second(json!({ "PT-103_bar": true }))),
        ("done type", changed(json!({ "done": "cmd-1" }))),
        ("done item type", changed(json!({ "done": [1] }))),
        ("rejected type", changed(json!({ "rejected": null }))),
        (
            "no status",
            json!({ "device": "SF1", "boot": BOOT, "samples": [], "done": [], "rejected": [] }).to_string(),
        ),
        ("status type", without_samples(json!({ "status": [] }))),
        ("unknown state", status(json!({ "state": "offline" }))),
        ("problems type", status(json!({ "problems": "XT-107" }))),
        ("problem type", status(json!({ "problems": [1] }))),
        ("unknown network", status(json!({ "network": "5G" }))),
        ("send interval too long", status(json!({ "send_interval_s": 3601 }))),
        ("send interval zero", status(json!({ "send_interval_s": 0 }))),
        ("send interval missing", status(json!({ "send_interval_s": null }))),
        ("text in status", status(json!({ "lost": "none" }))),
        ("status names a board", status(json!({ "device": 2 }))),
        ("status says when", status(json!({ "seen_utc_ms": 2 }))),
    ];

    let incomplete = ["state", "problems", "network", "send_interval_s"].map(|name| {
        let mut status = board_status();
        status.as_object_mut().unwrap().remove(name);
        (name, without_samples(json!({ "status": status })))
    });

    for (name, body) in bad_bodies.into_iter().chain(incomplete) {
        let reply = app.post("/v1/samples").token(DEVICE_KEY).body(body).await;
        assert_eq!(reply.status(), 400, "{name}");
        let reply: Value = reply.json();
        assert!(!reply["error"].as_str().unwrap().is_empty(), "{name}");
    }
    app.assert_database_empty("samples").await;
    app.assert_database_empty("devices").await;
}

#[laravel::test]
async fn accepts_the_extremes_the_contract_allows(app: Application) {
    let device = "A".repeat(16);
    let id = |number: &str| format!("{device}-{BOOT}-{number}");
    let last = json!({ "id": id("1234567890"), "utc_ms": i64::MAX, "TT-101_degC": -9e299 });
    let first = json!({ "id": id("0"), "utc_ms": 0 });
    let samples = vec![first.clone(), last.clone()];

    send(&app, with(&upload(samples), json!({ "device": device }))).await;
    assert_eq!(list(&app, "/v1/samples").await, [last, first]);
}

#[laravel::test]
async fn refuses_a_body_that_is_too_big(app: Application) {
    app.post("/v1/samples")
        .token(DEVICE_KEY)
        .body("x".repeat(256 * 1024 + 1))
        .await
        .assert_status(413)
        .assert_json_structure(json!(["error"]));
}

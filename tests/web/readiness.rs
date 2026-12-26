use app::testing::DEVICE_KEY;
use laravel::inertia::AssertablePage;
use laravel::testing::prelude::*;
use serde_json::Value;

use crate::NOW_MS;

/// Sends an upload from a board that is fit in every way, apart from the changes.
struct Board<'a> {
    app: &'a Application,
    boot: &'static str,
}

impl Board<'_> {
    async fn send(&self, now_ms: i64, status: Value, samples: &[(i64, Value)]) {
        let samples: Vec<_> = samples
            .iter()
            .map(|(utc_ms, changes)| {
                let id = json!({ "id": format!("SF1-{}-{}", self.boot, utc_ms / 1000), "utc_ms": utc_ms });
                with(with(good_reading(), id), changes.clone())
            })
            .collect();
        let upload = json!({
            "device": "SF1", "boot": self.boot, "status": with(good_status(), status), "samples": samples,
            "done": [], "rejected": [],
        });
        self.app
            .travel_to(laravel::time::Timestamp::from_millisecond(now_ms).unwrap());
        self.app
            .post("/v1/samples")
            .token(DEVICE_KEY)
            .json(upload)
            .await
            .assert_ok();
    }
}

fn board(app: &Application) -> Board<'_> {
    Board { app, boot: "8f3a21c4" }
}

fn good_status() -> Value {
    json!({
        "state": "ok", "problems": [], "network": "wired", "send_interval_s": 10, "sample_interval_s": 1,
        "reset_causes": 0, "chip_degC": 41.5, "memory_free_min_bytes": 51200, "stack_free_min_bytes": 1536,
    })
}

fn good_reading() -> Value {
    json!({
        "TT-101_degC": 23.0, "TT-102_degC": 22.0, "PT-103_bar": 1.0065, "MT-104_%RH": 45.0,
        "VT-105X_m/s2": 0.1, "VT-105Y_m/s2": 0.0, "VT-105Z_m/s2": 9.8,
        "ST-106X_deg/s": 0.1, "ST-106Y_deg/s": -0.2, "ST-106Z_deg/s": 0.0, "ET-110_V": 3.301,
    })
}

fn with(mut object: Value, changes: Value) -> Value {
    for (name, value) in changes.as_object().unwrap() {
        object[name] = value.clone();
    }
    object
}

async fn page(app: &Application) -> AssertablePage {
    app.get("/readiness").await.assert_ok().assert_inertia()
}

/// The names of the limits that are not kept, with how.
async fn broken_limits(app: &Application) -> Vec<(String, String)> {
    let page = page(app).await;
    let limits = page.prop("readiness.limits").and_then(Value::as_array).unwrap();
    limits
        .iter()
        .filter(|limit| limit["state"] != "within")
        .map(|limit| (text(&limit["subject"]), text(&limit["state"])))
        .collect()
}

/// The log, newest first, as (subject, kind, value).
async fn log(app: &Application) -> Vec<(String, String, Option<f64>)> {
    let page = page(app).await;
    let events = page.prop("events").and_then(Value::as_array).unwrap();
    events
        .iter()
        .map(|event| (text(&event["subject"]), text(&event["kind"]), event["value"].as_f64()))
        .collect()
}

fn text(value: &Value) -> String {
    value.as_str().unwrap().to_owned()
}

fn entry(subject: &str, kind: &str, value: impl Into<Option<f64>>) -> (String, String, Option<f64>) {
    (subject.into(), kind.into(), value.into())
}

fn broken(subject: &str, state: &str) -> (String, String) {
    (subject.into(), state.into())
}

#[laravel::test]
async fn without_a_board_it_is_no_go(app: Application) {
    page(&app)
        .await
        .component("Readiness")
        .equals("device", json!(null))
        .equals("events", json!([]))
        .equals("readiness.go", false)
        .equals("readiness.in_contact", false)
        .equals("readiness.fresh", false);
}

#[laravel::test]
async fn a_fit_board_is_go(app: Application) {
    board(&app).send(NOW_MS, json!({}), &[(NOW_MS, json!({}))]).await;

    page(&app)
        .await
        .equals("readiness.go", true)
        .equals("readiness.in_contact", true)
        .equals("readiness.fresh", true)
        .equals("readiness.problems", json!([]));
    assert!(broken_limits(&app).await.is_empty());
    assert!(log(&app).await.is_empty());
}

#[laravel::test]
async fn the_ends_of_a_limit_are_still_within_it(app: Application) {
    let values = [(10.0, true), (9.99, false), (35.0, true), (35.01, false)];
    for (seconds, (celsius, go)) in (0..).zip(values) {
        let reading = (NOW_MS + seconds * 1000, json!({ "TT-102_degC": celsius }));
        board(&app).send(NOW_MS, json!({}), &[reading]).await;
        page(&app).await.equals("readiness.go", go);
    }
}

#[laravel::test]
async fn directions_are_judged_together(app: Application) {
    let tilted = json!({ "VT-105X_m/s2": 0.0, "VT-105Y_m/s2": -9.8, "VT-105Z_m/s2": 0.0 });
    board(&app).send(NOW_MS, json!({}), &[(NOW_MS, tilted)]).await;
    page(&app).await.equals("readiness.go", true);

    let unknown = json!({ "VT-105Y_m/s2": null });
    board(&app).send(NOW_MS, json!({}), &[(NOW_MS + 1000, unknown)]).await;
    assert_eq!(broken_limits(&app).await, [broken("VT-105", "missing")]);
}

#[laravel::test]
async fn a_missing_value_is_no_go(app: Application) {
    let status = json!({ "chip_degC": null, "memory_free_min_bytes": 100 });
    board(&app)
        .send(NOW_MS, status, &[(NOW_MS, json!({ "PT-103_bar": null }))])
        .await;

    page(&app).await.equals("readiness.go", false);
    assert_eq!(
        broken_limits(&app).await,
        [
            broken("PT-103", "missing"),
            broken("chip_degC", "missing"),
            broken("memory_free_min_bytes", "outside"),
        ]
    );
}

#[laravel::test]
async fn a_problem_the_board_reports_is_no_go(app: Application) {
    let status = json!({ "state": "degraded", "problems": ["XT-107"] });
    board(&app).send(NOW_MS, status, &[(NOW_MS, json!({}))]).await;

    page(&app)
        .await
        .equals("readiness.go", false)
        .equals("readiness.problems", json!(["XT-107"]));
    assert!(broken_limits(&app).await.is_empty());
}

#[laravel::test]
async fn old_readings_prove_nothing(app: Application) {
    board(&app)
        .send(NOW_MS, json!({}), &[(NOW_MS - 33_000, json!({}))])
        .await;
    page(&app).await.equals("readiness.go", true);

    app.travel_to(laravel::time::Timestamp::from_millisecond(NOW_MS + 1).unwrap());
    page(&app)
        .await
        .equals("readiness.go", false)
        .equals("readiness.in_contact", true)
        .equals("readiness.fresh", false)
        .equals("readiness.limits.0.value", json!(null))
        .equals("readiness.limits.0.state", "missing");
    let broken = broken_limits(&app).await;
    assert!(broken.iter().all(|(subject, _)| subject.contains('-')), "{broken:?}");
}

#[laravel::test]
async fn a_board_that_samples_slowly_has_longer(app: Application) {
    let slow = json!({ "sample_interval_s": 60 });
    board(&app).send(NOW_MS, slow, &[(NOW_MS - 210_000, json!({}))]).await;

    page(&app).await.equals("readiness.fresh", true);
}

#[laravel::test]
async fn a_silent_board_is_no_go_whatever_it_last_said(app: Application) {
    let status = json!({ "problems": ["XT-107"] });
    board(&app).send(NOW_MS, status, &[(NOW_MS + 60_000, json!({}))]).await;
    app.travel_to(laravel::time::Timestamp::from_millisecond(NOW_MS + 30_001).unwrap());

    page(&app)
        .await
        .equals("readiness.go", false)
        .equals("readiness.in_contact", false)
        .equals("readiness.fresh", false)
        .equals("readiness.problems", json!([]));
    assert!(broken_limits(&app).await.iter().all(|(_, state)| state == "missing"));
}

#[laravel::test]
async fn each_crossing_of_a_limit_is_logged_once(app: Application) {
    let upload = [
        (NOW_MS + 3000, json!({ "TT-102_degC": null })),
        (NOW_MS, json!({ "TT-102_degC": 36.0 })),
        (NOW_MS + 1000, json!({ "TT-102_degC": 37.0 })),
        (NOW_MS + 2000, json!({ "TT-102_degC": 30.0 })),
    ];
    let expected = [
        entry("TT-102", "missing", None),
        entry("TT-102", "within", 30.0),
        entry("TT-102", "outside", 36.0),
    ];
    // The board sends again when the reply was lost.
    for _ in 0..2 {
        board(&app).send(NOW_MS, json!({}), &upload).await;
        assert_eq!(log(&app).await, expected);
    }

    page(&app).await.equals("events.0.utc_ms", NOW_MS + 3000);
}

#[laravel::test]
async fn the_health_of_the_chip_is_logged_too(app: Application) {
    board(&app).send(NOW_MS, json!({ "chip_degC": 90 }), &[]).await;
    board(&app).send(NOW_MS + 5000, json!({ "chip_degC": 91 }), &[]).await;
    board(&app).send(NOW_MS + 9000, json!({}), &[]).await;

    let expected = [entry("chip_degC", "within", 41.5), entry("chip_degC", "outside", 90.0)];
    assert_eq!(log(&app).await, expected);
}

#[laravel::test]
async fn a_restart_is_logged_with_its_cause(app: Application) {
    board(&app).send(NOW_MS, json!({}), &[]).await;
    let restarted = Board {
        app: &app,
        boot: "00000001",
    };
    for age_ms in [1000, 2000] {
        restarted.send(NOW_MS + age_ms, json!({ "reset_causes": 4 }), &[]).await;
    }

    assert_eq!(log(&app).await, [entry("boot", "restarted", 4.0)]);
    page(&app).await.equals("events.0.utc_ms", NOW_MS + 1000);
}

#[laravel::test]
async fn the_crossings_of_one_board_do_not_count_for_another(app: Application) {
    // This one sends almost nothing, so nearly all of its values are missing.
    crate::receive(&app, "SF2", 1, 60).await;
    board(&app).send(NOW_MS, json!({}), &[(NOW_MS, json!({}))]).await;

    app.get("/readiness?device=SF1")
        .await
        .assert_inertia()
        .has_count("events", 0);
}

#[laravel::test]
async fn a_limit_says_how_to_show_its_value(app: Application) {
    board(&app).send(NOW_MS, json!({}), &[(NOW_MS, json!({}))]).await;

    let page = page(&app).await;
    let limits = page.prop("readiness.limits").and_then(Value::as_array).unwrap();
    assert_eq!(
        limits[1],
        json!({
            "subject": "TT-102", "title": "Air temperature", "unit": "°C", "decimals": 1, "low": 10.0, "high": 35.0,
            "value": 22.0, "state": "within",
        })
    );
    assert_eq!(limits[9]["decimals"], 0);
}

#[laravel::test]
async fn the_page_and_its_log_are_about_the_device_asked_for(app: Application) {
    board(&app).send(NOW_MS, json!({ "chip_degC": 90 }), &[]).await;
    crate::receive(&app, "SF2", 1, 0).await;

    app.get("/readiness?device=SF1")
        .await
        .assert_inertia()
        .equals("device", "SF1")
        .has_count("events", 1);
    app.get("/readiness?device=SF9").await.assert_status(404);
}

use app::testing::{ADMIN_KEY, DEVICE_KEY};
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use serde_json::Value;

use crate::{BOOT, command, list, send, upload, with};

const OCTETS: &str = "application/octet-stream";
const START_MS: i64 = 1_798_135_200_000;

/// A file that starts as the firmware's build makes it, and is larger than 64 KB, as MySQL's smallest column is not.
fn file(version: [u8; 3]) -> Vec<u8> {
    let [major, minor, revision] = version;
    let mut file = vec![0xA5; 100_000];
    file[..4].copy_from_slice(&[0x3d, 0xb8, 0xf3, 0x96]);
    file[20..24].copy_from_slice(&[major, minor, revision, 0]);
    file
}

async fn release(app: &Application, file: Vec<u8>) -> TestResponse {
    app.post("/v1/firmware")
        .token(ADMIN_KEY)
        .header("content-type", OCTETS)
        .body(file)
        .await
}

fn from_board(boot: &str, version: &str, on_trial: bool, problem: Option<&str>) -> Value {
    let firmware = json!({ "version": version, "on_trial": on_trial, "problem": problem });
    with(&upload(vec![]), json!({ "boot": boot, "firmware": firmware }))
}

async fn order(app: &Application, version: &str) -> TestResponse {
    let body = json!({ "device": "SF1", "update_firmware": version });
    app.post("/v1/commands").token(ADMIN_KEY).json(body).await
}

/// SF1 runs 1.0.0, has been told to update to 1.1.0, and says that it will.
async fn begin(app: &Application) -> String {
    release(app, file([1, 1, 0])).await.assert_ok();
    send(app, from_board(BOOT, "1.0.0", false, None)).await;
    let id = command(app, json!({ "update_firmware": "1.1.0" })).await;
    agree(app, &id, None).await;
    id
}

async fn agree(app: &Application, id: &str, problem: Option<&str>) {
    let agreed = with(&from_board(BOOT, "1.0.0", false, problem), json!({ "done": [id] }));
    assert_eq!(send(app, agreed).await, [] as [Value; 0]);
}

/// The newest command's status and problem.
async fn outcome(app: &Application) -> (String, Value) {
    let newest = list(app, "/v1/commands?limit=1").await.remove(0);
    (newest["status"].as_str().unwrap().to_owned(), newest["problem"].clone())
}

fn failed(problem: &str) -> (String, Value) {
    ("failed".into(), json!(problem))
}

#[laravel::test]
async fn a_board_downloads_exactly_what_was_released(app: Application) {
    let reply: Value = release(&app, file([1, 1, 0])).await.assert_ok().json();
    assert_eq!(reply, json!({ "version": "1.1.0", "size": 100_000 }));

    let download = app.get("/v1/firmware/1.1.0").token(DEVICE_KEY).await;
    assert!(download.bytes()[..] == file([1, 1, 0]));
    download
        .assert_ok()
        .assert_header("content-type", OCTETS)
        .assert_header("cache-control", "no-store");
    for missing in ["1.2.0", "1.1", "01.1.0", "nonsense"] {
        let address = format!("/v1/firmware/{missing}");
        app.get(&address).token(DEVICE_KEY).await.assert_status(404);
    }
}

#[laravel::test]
async fn reads_the_whole_version(app: Application) {
    let mut large = file([255, 255, 2]);
    large[23] = 1;

    let reply: Value = release(&app, large).await.assert_ok().json();
    assert_eq!(reply["version"], "255.255.258");
}

#[laravel::test]
async fn a_release_never_changes(app: Application) {
    let mut other = file([1, 1, 0]);
    other[99_999] = 0;

    release(&app, file([1, 1, 0])).await.assert_ok();
    release(&app, file([1, 1, 0])).await.assert_ok();
    release(&app, other).await.assert_status(409);
    let download = app.get("/v1/firmware/1.1.0").token(DEVICE_KEY).await;
    assert!(download.bytes()[..] == file([1, 1, 0]));
}

#[laravel::test]
async fn refuses_a_file_that_a_board_could_not_run(app: Application) {
    let largest = 0x1F_F000;
    let mut large = file([1, 1, 0]);
    large.resize(largest + 1, 0);

    for bad in [vec![], file([1, 1, 0])[..23].to_vec(), vec![0; 1000], large.clone()] {
        release(&app, bad).await.assert_status(400);
    }
    app.assert_database_empty("releases").await;
    large.truncate(largest);
    release(&app, large).await.assert_ok();
}

#[laravel::test]
async fn tells_the_board_which_version_and_size(app: Application) {
    release(&app, file([1, 1, 0])).await.assert_ok();
    send(&app, from_board(BOOT, "1.0.0", false, None)).await;
    let id = command(&app, json!({ "update_firmware": "1.1.0", "sample_now": true })).await;

    assert_eq!(
        send(&app, from_board(BOOT, "1.0.0", false, None)).await,
        [json!({ "id": id, "sample_now": true, "update_firmware": { "version": "1.1.0", "size": 100_000 } })]
    );
}

#[laravel::test]
async fn refuses_an_update_that_cannot_work(app: Application) {
    release(&app, file([1, 1, 0])).await.assert_ok();
    order(&app, "1.1.0").await.assert_status(400); // Never heard of SF1...
    send(&app, upload(vec![])).await;
    order(&app, "1.1.0").await.assert_status(400); // ...and it has not said what it runs.
    for running in ["1.1.0", "1.10.0", "2.0.0"] {
        send(&app, from_board(BOOT, running, false, None)).await;
        order(&app, "1.1.0").await.assert_status(400);
    }
    send(&app, from_board(BOOT, "1.0.9", false, None)).await;
    for unknown in ["1.2.0", "1.1", "", "1.1.0.0", "256.0.0"] {
        order(&app, unknown).await.assert_status(400);
    }
    app.assert_database_empty("commands").await;
    order(&app, "1.1.0").await.assert_ok();
}

#[laravel::test]
async fn one_update_at_a_time(app: Application) {
    release(&app, file([1, 2, 0])).await.assert_ok();
    let id = begin(&app).await;
    order(&app, "1.2.0").await.assert_status(400);

    send(&app, from_board(BOOT, "1.0.0", false, Some("no answer"))).await;
    command(&app, json!({ "sample_now": true })).await; // It waits too, but is no update...
    let next = command(&app, json!({ "update_firmware": "1.2.0" })).await;
    order(&app, "1.1.0").await.assert_status(400);
    assert_ne!(id, next);
}

#[laravel::test]
async fn an_update_has_worked_once_the_board_keeps_it(app: Application) {
    begin(&app).await;
    let updating = ("updating".to_owned(), json!(null));
    assert_eq!(outcome(&app).await, updating);

    send(&app, from_board(BOOT, "1.0.0", false, None)).await;
    assert_eq!(outcome(&app).await, updating);
    send(&app, from_board("00000001", "1.1.0", true, None)).await;
    assert_eq!(outcome(&app).await, updating);
    send(&app, from_board("00000001", "1.1.0", false, None)).await;
    assert_eq!(outcome(&app).await, ("installed".into(), json!(null)));
}

#[laravel::test]
async fn an_update_fails_for_the_reason_the_board_gives_and_is_not_repeated(app: Application) {
    begin(&app).await;

    let commands = send(&app, from_board(BOOT, "1.0.0", false, Some("no answer"))).await;
    assert_eq!(outcome(&app).await, failed("no answer"));
    assert_eq!(commands, [] as [Value; 0]);
    let after_restart = send(&app, from_board("00000001", "1.0.0", false, None)).await;
    assert_eq!(after_restart, [] as [Value; 0]);
}

#[laravel::test]
async fn a_board_may_refuse_an_update(app: Application) {
    release(&app, file([1, 1, 0])).await.assert_ok();
    send(&app, from_board(BOOT, "1.0.0", false, None)).await;
    let id = command(&app, json!({ "update_firmware": "1.1.0" })).await;

    send(
        &app,
        with(&from_board(BOOT, "1.0.0", false, None), json!({ "rejected": [id] })),
    )
    .await;
    assert_eq!(outcome(&app).await, ("rejected".into(), json!(null)));
}

#[laravel::test]
async fn an_update_fails_if_the_board_goes_back(app: Application) {
    begin(&app).await;

    send(&app, from_board("00000001", "1.1.0", true, None)).await;
    send(&app, from_board("00000002", "1.0.0", false, None)).await;
    assert_eq!(outcome(&app).await, failed("the board restarted with firmware 1.0.0"));
}

#[laravel::test]
async fn an_update_does_not_count_if_someone_installed_another_version_by_cable(app: Application) {
    begin(&app).await;

    send(&app, from_board("00000001", "1.2.0", false, None)).await;
    assert_eq!(outcome(&app).await, failed("the board restarted with firmware 1.2.0"));
}

#[laravel::test]
async fn an_update_fails_if_the_board_comes_back_with_firmware_that_cannot_update(app: Application) {
    begin(&app).await;

    send(&app, with(&upload(vec![]), json!({ "boot": "00000001" }))).await;
    assert_eq!(outcome(&app).await, failed("the board restarted with older firmware"));
}

#[laravel::test]
async fn an_earlier_failure_does_not_count_against_the_next_try(app: Application) {
    begin(&app).await;
    send(&app, from_board(BOOT, "1.0.0", false, Some("no answer"))).await;
    let again = command(&app, json!({ "update_firmware": "1.1.0" })).await;

    // The board says so again if the reply was lost.
    agree(&app, &again, Some("no answer")).await;
    agree(&app, &again, Some("no answer")).await;
    assert_eq!(outcome(&app).await, ("updating".into(), json!(null)));
}

#[laravel::test]
async fn a_restart_restores_settings_but_not_the_update(app: Application) {
    release(&app, file([1, 1, 0])).await.assert_ok();
    send(&app, from_board(BOOT, "1.0.0", false, None)).await;
    let id = command(&app, json!({ "update_firmware": "1.1.0", "set_sample_interval_s": 5 })).await;
    agree(&app, &id, None).await;

    let commands = send(&app, from_board("00000001", "1.1.0", true, None)).await;
    let id = commands[0]["id"].clone();
    assert_eq!(commands, [json!({ "id": id, "set_sample_interval_s": 5 })]);
}

#[laravel::test]
async fn a_board_that_updates_may_be_silent_for_12_minutes(app: Application) {
    let travel = |elapsed_ms| app.travel_to(laravel::time::Timestamp::from_millisecond(START_MS + elapsed_ms).unwrap());
    travel(0);
    begin(&app).await;

    travel(720_000);
    assert_eq!(list(&app, "/v1/status").await[0]["state"], "ok");
    travel(720_001);
    assert_eq!(list(&app, "/v1/status").await[0]["state"], "offline");
}

#[laravel::test]
async fn the_status_says_which_firmware_runs(app: Application) {
    send(&app, from_board(BOOT, "1.0.0", false, Some("no answer"))).await;

    assert_eq!(
        list(&app, "/v1/status").await[0]["firmware"],
        json!({ "version": "1.0.0", "on_trial": false, "problem": "no answer" })
    );
}

#[laravel::test]
async fn refuses_firmware_that_makes_no_sense(app: Application) {
    for firmware in [
        json!(null),
        json!("1.0.0"),
        json!({ "version": "1.0", "on_trial": false, "problem": null }),
        json!({ "version": "1.0.0", "on_trial": 1, "problem": null }),
        json!({ "version": "1.0.0", "on_trial": false, "problem": 5 }),
        json!({ "version": "1.0.0", "on_trial": false, "problem": "x".repeat(201) }),
    ] {
        let body = with(&upload(vec![]), json!({ "firmware": firmware }));
        let reply = app.post("/v1/samples").token(DEVICE_KEY).json(body).await;
        assert_eq!(reply.status(), 400, "{firmware}");
    }
}

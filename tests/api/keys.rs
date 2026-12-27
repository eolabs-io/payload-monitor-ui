use app::config::keys::ApiKey;
use app::testing::{ADMIN_KEY, DEVICE_KEY};
use laravel::testing::prelude::*;

use crate::upload;

#[laravel::test]
async fn each_key_opens_only_its_own_doors(app: Application) {
    let now = json!({ "device": "SF1", "sample_now": true });
    let doors = [
        ("POST", "/v1/samples", upload(vec![]), DEVICE_KEY),
        ("GET", "/v1/samples", json!(null), ADMIN_KEY),
        ("POST", "/v1/commands", now, ADMIN_KEY),
        ("GET", "/v1/commands", json!(null), ADMIN_KEY),
        ("GET", "/v1/status", json!(null), ADMIN_KEY),
    ];

    for (method, address, body, right_key) in doors {
        let longer = format!("{right_key}x");
        for key in [DEVICE_KEY, ADMIN_KEY, "wrong", "", &longer] {
            let request = if method == "GET" {
                app.get(address)
            } else {
                app.post(address).json(body.clone())
            };
            let reply = request.header("authorization", format!("Bearer {key}")).await;
            let expected = if key == right_key { 200 } else { 401 };
            assert_eq!(reply.status(), expected, "{method} {address} with {key:?}");
        }
    }
}

#[laravel::test]
async fn only_boards_fetch_firmware_and_only_admins_release_it(app: Application) {
    for (key, fetching, releasing) in [(DEVICE_KEY, 404, 401), (ADMIN_KEY, 401, 400), ("wrong", 401, 401)] {
        app.get("/v1/firmware/1.1.0").token(key).await.assert_status(fetching);
        app.post("/v1/firmware").token(key).await.assert_status(releasing);
    }
    app.get("/v1/firmware/1.1.0").await.assert_status(401);
}

#[laravel::test]
async fn the_key_must_be_a_bearer_token(app: Application) {
    for value in [ADMIN_KEY.to_owned(), format!("Basic {ADMIN_KEY}")] {
        app.get("/v1/samples")
            .header("authorization", value)
            .await
            .assert_status(401);
    }
    app.get("/v1/samples")
        .await
        .assert_status(401)
        .assert_json_structure(json!(["error"]));
}

#[laravel::test]
async fn unknown_addresses_answer_in_json(app: Application) {
    app.get("/v1/other")
        .await
        .assert_status(404)
        .assert_json_structure(json!(["error"]));
}

#[test]
fn a_key_has_at_least_16_characters() {
    assert!("123456789012345".parse::<ApiKey>().is_err());
    assert!("1234567890123456".parse::<ApiKey>().is_ok());
}

#[test]
#[should_panic(expected = "must be different")]
fn the_two_keys_must_differ() {
    app::testing::configure()
        .with_env("PAYLOAD_MONITOR_DEVICE_KEY", ADMIN_KEY)
        .create();
}

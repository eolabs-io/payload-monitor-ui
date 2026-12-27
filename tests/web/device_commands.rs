use app::models::User;
use laravel::testing::prelude::*;

use crate::{NOW_MS, receive, receive_with_firmware, release};

#[laravel::test]
async fn queues_a_command_and_lists_it(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 1, 0).await;

    app.post("/devices/SF1/commands")
        .acting_as(&user)
        .from("/commands?device=SF1")
        .form([
            ("set_sample_interval_s", "10"),
            ("set_send_interval_s", ""),
            ("sample_now", "on"),
        ])
        .await
        .assert_redirect_to("/commands?device=SF1");

    app.get("/commands")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Commands")
        .equals("devices", json!([{ "name": "SF1", "last_seen_ms": NOW_MS }]))
        .equals("device", "SF1")
        .equals("now_ms", NOW_MS)
        .has_count("commands", 1)
        .equals("commands.0.device", "SF1")
        .equals("commands.0.status", "waiting")
        .equals("commands.0.set_sample_interval_s", 10)
        .equals("commands.0.sample_now", true)
        .missing("commands.0.set_send_interval_s");
    Ok(())
}

#[laravel::test]
async fn lists_only_the_ten_latest_commands_of_the_device_shown(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 1, 0).await;
    receive(&app, "SF2", 1, 0).await;
    app.post("/devices/SF2/commands")
        .acting_as(&user)
        .form([("sample_now", "on")])
        .await
        .assert_redirect();
    for seconds in 1..=11 {
        let form = [("set_send_interval_s", seconds.to_string())];
        app.post("/devices/SF1/commands")
            .acting_as(&user)
            .form(form)
            .await
            .assert_redirect();
    }

    let page = app.get("/commands?device=SF1").acting_as(&user).await.assert_inertia();
    page.has_count("commands", 10)
        .equals("commands.0.set_send_interval_s", 11);
    Ok(())
}

#[laravel::test]
async fn offers_only_newer_firmware_and_queues_it(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 1, 0).await;
    app.get("/commands")
        .await
        .assert_inertia()
        .equals("firmware", json!(null))
        .has_count("releases", 0);

    for version in ["0.9.0", "1.0.0", "1.9.0", "1.10.0"] {
        release(&app, version).await;
    }
    receive_with_firmware(&app, "SF1", "1.0.0").await;
    app.get("/commands")
        .await
        .assert_inertia()
        .equals(
            "firmware",
            json!({ "version": "1.0.0", "on_trial": false, "problem": null }),
        )
        .equals("releases", json!(["1.10.0", "1.9.0"]));

    for wrong in ["1.0.0", "1.2.0", "x"] {
        app.post("/devices/SF1/commands")
            .acting_as(&user)
            .form([("update_firmware", wrong)])
            .await
            .assert_invalid(&["update_firmware"]);
    }
    app.assert_database_empty("commands").await;
    app.post("/devices/SF1/commands")
        .acting_as(&user)
        .form([("update_firmware", "1.9.0"), ("set_send_interval_s", "")])
        .await
        .assert_redirect();
    app.get("/commands")
        .await
        .assert_inertia()
        .equals("commands.0.update_firmware.version", "1.9.0");
    Ok(())
}

#[laravel::test]
async fn refuses_what_the_board_would_reject(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 1, 0).await;

    for (field, value) in [
        ("set_sample_interval_s", "0"),
        ("set_sample_interval_s", "3601"),
        ("set_send_interval_s", "0"),
        ("set_send_interval_s", "3601"),
        ("set_send_interval_s", "x"),
    ] {
        app.post("/devices/SF1/commands")
            .acting_as(&user)
            .form([(field, value)])
            .await
            .assert_invalid(&[field]);
    }
    let nothing = [("set_sample_interval_s", "")];
    app.post("/devices/SF1/commands")
        .acting_as(&user)
        .form(nothing)
        .await
        .assert_invalid(&["sample_now"]);
    app.assert_database_empty("commands").await;
    Ok(())
}

#[laravel::test]
async fn only_known_devices_and_logged_in_people(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    receive(&app, "SF1", 1, 0).await;
    let form = [("sample_now", "on")];

    app.post("/devices/SF9/commands")
        .acting_as(&user)
        .form(form)
        .await
        .assert_status(404);
    app.post("/devices/SF1/commands")
        .form(form)
        .await
        .assert_redirect_to("/login");
    app.assert_database_empty("commands").await;
    app.get("/commands?device=SF9")
        .acting_as(&user)
        .await
        .assert_status(404);
    Ok(())
}

#[laravel::test]
async fn the_page_opens_before_any_board_has_sent(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/commands")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Commands")
        .equals("device", json!(null))
        .has_count("commands", 0);
    Ok(())
}

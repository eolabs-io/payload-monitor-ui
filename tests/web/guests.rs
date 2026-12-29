use laravel::testing::prelude::*;

use crate::receive;

#[laravel::test]
async fn anyone_can_look_at_every_page(app: Application) {
    receive(&app, "SF1", 1, 0).await;

    for (address, component) in [
        ("/", "Overview"),
        ("/instruments", "Instruments"),
        ("/readiness", "Readiness"),
        ("/readings", "Dashboard"),
        ("/commands", "Commands"),
        ("/design", "Design"),
        ("/demonstration", "Demonstration"),
    ] {
        app.get(address)
            .await
            .assert_ok()
            .assert_inertia()
            .component(component)
            .equals("user", json!(null))
            .equals("device", "SF1");
    }
}

#[laravel::test]
async fn only_people_who_are_logged_in_can_send_commands(app: Application) {
    receive(&app, "SF1", 1, 0).await;

    app.post("/devices/SF1/commands")
        .form([("sample_now", "on")])
        .await
        .assert_redirect_to("/login");
    app.assert_database_empty("commands").await;
}

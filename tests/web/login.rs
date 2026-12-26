use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn people_log_in_and_out(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let page = app.get("/login").await;
    page.assert_ok()
        .assert_see_html(r#""encryptHistory":true"#)
        .assert_inertia()
        .component("Login");

    let form = [("email", user.email.to_uppercase()), ("password", "password".into())];
    let response = app.post("/login").form(form).await;
    response.assert_redirect_to("/").assert_authenticated_as(&user);

    app.get("/")
        .with_cookies_from(&response)
        .await
        .assert_inertia()
        .equals("user", json!({ "name": user.name }));
    app.post("/logout")
        .with_cookies_from(&response)
        .await
        .assert_redirect_to("/login")
        .assert_guest();
    Ok(())
}

#[laravel::test]
async fn a_wrong_password_is_refused(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let form = [("email", user.email.as_str()), ("password", "wrong")];
    app.post("/login")
        .form(form)
        .await
        .assert_invalid(&["email"])
        .assert_guest();
    Ok(())
}

#[laravel::test]
async fn guessing_is_slowed_down(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    for _ in 0..5 {
        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "wrong")])
            .await;
    }

    let right = [("email", user.email.as_str()), ("password", "password")];
    app.post("/login")
        .form(right)
        .await
        .assert_invalid(&["email"])
        .assert_guest();
    Ok(())
}

/// The proxy says that people came by HTTPS, though it passes requests on by HTTP.
async fn scheme_told_by_a_proxy_at(app: &Application, ip: [u8; 4]) -> String {
    let reply = app
        .post("/logout")
        .with_ip(ip)
        .header("x-forwarded-proto", "https")
        .await;
    let (scheme, _) = reply.header("location").unwrap().split_once("://").unwrap();
    scheme.to_owned()
}

#[laravel::test]
async fn here_only_a_proxy_on_this_computer_is_believed(app: Application) {
    assert_eq!(scheme_told_by_a_proxy_at(&app, [127, 0, 0, 1]).await, "https");
    assert_eq!(scheme_told_by_a_proxy_at(&app, [203, 0, 113, 9]).await, "http");
}

fn on_laravel_cloud() -> Application {
    app::testing::without_database()
        .with_env("APP_ENV", "production")
        .with_env("LARAVEL_CLOUD", "1")
        // The test's requests take their scheme from here; Cloud passes them on by HTTP.
        .with_env("APP_URL", "http://payload.example")
        .create()
}

/// Its proxies have no fixed address.
#[laravel::test(app = on_laravel_cloud)]
async fn on_laravel_cloud_its_proxy_is_believed(app: Application) {
    assert_eq!(scheme_told_by_a_proxy_at(&app, [10, 1, 2, 3]).await, "https");
}

#[laravel::test]
async fn the_overview_is_the_first_page_after_logging_in(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let form = [("email", user.email.as_str()), ("password", "password")];
    let response = app.post("/login").form(form).await;
    response.assert_redirect_to("/");

    let page = app.get("/").with_cookies_from(&response).await.assert_inertia();
    page.component("Overview");
    app.get("/login").acting_as(&user).await.assert_redirect_to("/");
    Ok(())
}

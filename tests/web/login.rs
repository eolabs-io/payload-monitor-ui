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

#[laravel::test]
async fn redirects_stay_on_https_behind_a_proxy_on_this_computer(app: Application) {
    let request = |ip: [u8; 4]| app.post("/logout").with_ip(ip).header("x-forwarded-proto", "https");

    let trusted = request([127, 0, 0, 1]).await;
    assert!(trusted.header("location").unwrap().starts_with("https://"));

    let stranger = request([203, 0, 113, 9]).await;
    assert!(stranger.header("location").unwrap().starts_with("http://"));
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

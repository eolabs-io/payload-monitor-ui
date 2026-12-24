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

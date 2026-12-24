use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_command_line_creates_people_who_can_log_in(app: Application) {
    app.command("user:create")
        .expects_question("Name", "Ada")
        .expects_question("Email", "Ada@Example.com")
        .expects_password("Password", "correct horse battery")
        .await
        .assert_successful();

    let form = [("email", "ada@example.com"), ("password", "correct horse battery")];
    app.post("/login")
        .form(form)
        .await
        .assert_redirect_to("/")
        .assert_authenticated();
}

#[laravel::test]
async fn an_email_is_used_once(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.command("user:create")
        .expects_question("Name", "Ada")
        .expects_question("Email", &user.email)
        .expects_password("Password", "correct horse battery")
        .await
        .assert_failed()
        .assert_error_output_contains("already");
    app.assert_database_count("users", 1).await;
    Ok(())
}

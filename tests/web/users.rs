use app::models::User;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_command_line_creates_people_who_can_log_in(app: Application) {
    app.command("user:create")
        .expects_question("Name", "Ada")
        .expects_question("Email", "Ada@Example.com")
        .expects_password("Password", "twelve chars")
        .await
        .assert_successful();

    let form = [("email", "ada@example.com"), ("password", "twelve chars")];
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
        .expects_password("Password", "twelve chars")
        .await
        .assert_failed()
        .assert_error_output_contains("already");
    app.assert_database_count("users", 1).await;
    Ok(())
}

async fn answer(app: &Application, name: &str, email: &str, password: &str) {
    app.command("user:create")
        .expects_question("Name", name)
        .expects_question("Email", email)
        .expects_password("Password", password)
        .await;
}

#[laravel::test]
#[should_panic(expected = "input required")]
async fn a_name_is_needed(app: Application) {
    answer(&app, "", "ada@example.com", "twelve chars").await;
}

#[laravel::test]
#[should_panic(expected = "Enter an email address.")]
async fn an_email_address_is_needed(app: Application) {
    answer(&app, "Ada", "ada", "twelve chars").await;
}

#[laravel::test]
#[should_panic(expected = "Use at least 12 characters.")]
async fn a_long_password_is_needed(app: Application) {
    answer(&app, "Ada", "ada@example.com", "eleven char").await;
}

use laravel::console::{Console, command};
use laravel::model::create;

use crate::models::User;

const MIN_PASSWORD_LENGTH: usize = 12;

/// Create a person who can log in to the dashboard.
#[command("user:create")]
pub async fn create_user(console: &mut Console) -> laravel::Result<u8> {
    let name = console.ask("Name").required(true).await?;
    let email = console
        .ask("Email")
        .required(true)
        .validate(|email: &String| check_email(email))
        .await?
        .to_lowercase();
    let password = console
        .password("Password")
        .required(true)
        .validate(|password: &String| check_password(password))
        .await?;

    if User::query().filter(User::email.eq(&email)).exists().await? {
        console.error(format!("`{email}` already has an account."));
        return Ok(1);
    }
    create!(User {
        name,
        email: &email,
        password
    })
    .await?;
    console.success(format!("`{email}` can now log in."));

    Ok(0)
}

fn check_email(email: &str) -> Result<(), &'static str> {
    if email.contains('@') {
        Ok(())
    } else {
        Err("Enter an email address.")
    }
}

fn check_password(password: &str) -> Result<(), String> {
    if password.chars().count() >= MIN_PASSWORD_LENGTH {
        Ok(())
    } else {
        Err(format!("Use at least {MIN_PASSWORD_LENGTH} characters."))
    }
}

use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use crate::models::User;

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        Ok(props! {
            name => laravel::config().app.name.clone(),
            user => user.map(|user| json!({ "name": user.name })),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }

    /// So that the back button cannot show a page as someone who has logged out.
    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}

use laravel::config::Section;
use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::config::starfall::Keys;

/// Which of the two keys a route opens for.
#[derive(Clone, Copy)]
pub enum Door {
    Device,
    Admin,
}

#[middleware]
pub async fn require_key(keys: Section<Keys>, request: Request, next: Next, door: Door) -> laravel::Result<Response> {
    let key = match door {
        Door::Device => &keys.device,
        Door::Admin => &keys.admin,
    };
    if !request.bearer_token().is_some_and(|given| key.opens_for(given)) {
        laravel::abort!(401, "wrong or missing key");
    }

    Ok(next.run(request).await)
}

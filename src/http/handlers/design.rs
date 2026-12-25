use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use super::boards::{Boards, Selection};

/// The same for every device; the one chosen only stays chosen in the links to the other pages.
pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards { device, .. } = Boards::choose(selection.device.as_deref()).await?;

    Ok(inertia::render("Design", props! { device }))
}

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use super::boards::{Boards, Selection};
use super::dashboard::latest_reading;

#[laravel::auth::page(home)]
pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards {
        devices,
        device,
        now_ms,
    } = Boards::choose(selection.device.as_deref()).await?;

    Ok(inertia::render(
        "Overview",
        props! {
            devices,
            device,
            now_ms,
            latest => latest_reading(device.as_deref()).await?,
        },
    ))
}

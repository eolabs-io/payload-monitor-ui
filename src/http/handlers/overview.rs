use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::Value;

use super::boards::{Boards, Selection};
use super::dashboard::latest_reading;
use crate::models::Device;

#[laravel::auth::page(home)]
pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards {
        devices,
        device,
        now_ms,
        ..
    } = Boards::choose(selection.device.as_deref()).await?;

    Ok(inertia::render(
        "Overview",
        props! {
            devices,
            device,
            now_ms,
            status => latest_status(device.as_deref()).await?,
            latest => latest_reading(device.as_deref()).await?,
        },
    ))
}

pub(super) async fn latest_status(device: Option<&str>) -> laravel::Result<Option<Value>> {
    let device = Device::query()
        .filter(Device::name.eq(device.unwrap_or_default()))
        .first()
        .await?;

    match device {
        Some(device) => device.status_now().await,
        None => Ok(None),
    }
}

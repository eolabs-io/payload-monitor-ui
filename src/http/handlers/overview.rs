use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use super::dashboard::{latest_reading, list_devices, select_device};
use crate::models::Device;

#[laravel::query]
pub struct Selection {
    device: Option<String>,
}

#[laravel::auth::page(home)]
pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let devices = Device::query().order_by(Device::name.asc()).get().await?;
    let device = select_device(&devices, selection.device.as_deref())?;

    Ok(inertia::render(
        "Overview",
        props! {
            devices => list_devices(&devices),
            device,
            now_ms => laravel::now().timestamp().as_millisecond(),
            latest => latest_reading(device).await?,
        },
    ))
}

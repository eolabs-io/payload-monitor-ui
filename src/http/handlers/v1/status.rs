use laravel::prelude::*;
use serde_json::{Value, json};

use crate::models::Device;

pub async fn index() -> laravel::Result<Json<Value>> {
    let mut statuses = Vec::new();
    for device in Device::query().order_by(Device::name.asc()).get().await? {
        statuses.extend(device.status_now().await?);
    }

    Ok(Json(json!({ "devices": statuses })))
}

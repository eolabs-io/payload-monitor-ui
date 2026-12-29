//! Which board a page is about. Every page lets a person choose one.

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::firmware::FirmwareStatus;
use crate::models::Device;

#[laravel::query]
pub struct Selection {
    pub(super) device: Option<String>,
}

pub(super) struct Boards {
    pub devices: Vec<Value>,
    /// The device asked for, or else the first in the alphabet.
    pub device: Option<String>,
    /// What that device runs, if it says so.
    pub firmware: Option<FirmwareStatus>,
    pub now_ms: i64,
}

impl Boards {
    /// Asking for an unknown device is not found.
    pub async fn choose(wanted: Option<&str>) -> laravel::Result<Self> {
        let devices = Device::query().order_by(Device::name.asc()).get().await?;
        let device = match wanted {
            Some(wanted) => Some(devices.iter().find(|device| device.name == wanted).or_abort(404)?),
            None => devices.first(),
        };

        Ok(Self {
            device: device.map(|device| device.name.clone()),
            firmware: device.and_then(|device| device.firmware.clone()),
            devices: devices.iter().map(listing).collect(),
            now_ms: laravel::now().timestamp().as_millisecond(),
        })
    }
}

fn listing(device: &Device) -> Value {
    json!({ "name": device.name, "last_seen_ms": device.last_seen_at.as_millisecond() })
}

/// A page on which the device chosen only stays chosen in the links to the other pages.
pub async fn same_for_every_device(component: &'static str, selection: &Selection) -> laravel::Result<Page> {
    let Boards { device, .. } = Boards::choose(selection.device.as_deref()).await?;

    Ok(inertia::render(component, props! { device }))
}

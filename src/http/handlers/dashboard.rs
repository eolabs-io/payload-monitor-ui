use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::models::{Command, Device, Sample};

const COMMANDS_SHOWN: u64 = 10;
/// Enough to fill the width of a chart.
const READINGS_SHOWN: i64 = 300;

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Range {
    FiveMinutes,
    #[default]
    Hour,
    Day,
    Week,
}

impl Range {
    fn length_ms(self) -> i64 {
        let minutes = match self {
            Self::FiveMinutes => 5,
            Self::Hour => 60,
            Self::Day => 24 * 60,
            Self::Week => 7 * 24 * 60,
        };
        minutes * 60_000
    }
}

#[laravel::query]
pub struct Selection {
    device: Option<String>,
    #[default]
    range: Range,
}

#[laravel::auth::page(home)]
pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let devices = Device::query().order_by(Device::name.asc()).get().await?;
    let device = select_device(&devices, selection.device.as_deref())?;
    let now_ms = laravel::now().timestamp().as_millisecond();
    let from_ms = now_ms - selection.range.length_ms();

    Ok(inertia::render(
        "Dashboard",
        props! {
            devices => list_devices(&devices),
            device,
            range => selection.range,
            now_ms,
            from_ms,
            latest => latest_reading(device).await?,
            readings => readings_between(device, from_ms, now_ms).await?,
            commands => latest_commands(device).await?,
        },
    ))
}

pub(super) fn list_devices(devices: &[Device]) -> Vec<Value> {
    devices
        .iter()
        .map(|device| json!({ "name": device.name, "last_seen_ms": device.last_seen_at.as_millisecond() }))
        .collect()
}

/// The device asked for, or else the first. An unknown one is not found.
pub(super) fn select_device<'a>(devices: &'a [Device], wanted: Option<&str>) -> laravel::Result<Option<&'a str>> {
    let Some(wanted) = wanted else {
        return Ok(devices.first().map(|device| device.name.as_str()));
    };
    let device = devices.iter().find(|device| device.name == wanted).or_abort(404)?;

    Ok(Some(&device.name))
}

pub(super) async fn latest_reading(device: Option<&str>) -> laravel::Result<Option<Value>> {
    let sample = Sample::query()
        .filter(Sample::device.eq(device.unwrap_or_default()))
        .order_by(Sample::utc_ms.desc())
        .order_by(Sample::id.desc())
        .first()
        .await?;

    Ok(sample.map(|sample| sample.reading))
}

/// Readings spread evenly over a period, oldest first: the last to arrive in each of its equal parts.
async fn readings_between(device: Option<&str>, from_ms: i64, to_ms: i64) -> laravel::Result<Vec<Value>> {
    let part_ms = (to_ms - from_ms) / READINGS_SHOWN;

    db::query!(
        "SELECT reading FROM samples WHERE id IN (
            SELECT MAX(id) FROM samples
            WHERE device = {device} AND utc_ms BETWEEN {from_ms} AND {to_ms}
            GROUP BY utc_ms / {part_ms}
        ) ORDER BY utc_ms"
    )
    .select_as::<Value>()
    .await
}

async fn latest_commands(device: Option<&str>) -> laravel::Result<Vec<Value>> {
    let commands = Command::query()
        .filter(Command::device.eq(device.unwrap_or_default()))
        .order_by(Command::id.desc())
        .limit(COMMANDS_SHOWN)
        .get()
        .await?;

    Ok(commands.iter().map(Command::for_listing).collect())
}

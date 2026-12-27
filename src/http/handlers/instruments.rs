use std::collections::BTreeMap;

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::Value;

use super::boards::{Boards, Selection};
use super::dashboard::{Range, latest_reading, readings_between};
use super::overview::latest_status;

pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards {
        devices,
        device,
        now_ms,
        ..
    } = Boards::choose(selection.device.as_deref()).await?;
    let day = readings_between(device.as_deref(), now_ms - Range::Day.length_ms(), now_ms).await?;

    Ok(inertia::render(
        "Instruments",
        props! {
            devices,
            device,
            now_ms,
            status => latest_status(device.as_deref()).await?,
            latest => latest_reading(device.as_deref()).await?,
            day_highs => highs(&day),
        },
    ))
}

/// The highest value of each measurement.
fn highs(readings: &[Value]) -> BTreeMap<&str, f64> {
    let mut highs = BTreeMap::new();
    let measurements = readings.iter().filter_map(Value::as_object).flatten();
    for (name, value) in measurements.filter(|(name, _)| *name != "utc_ms") {
        if let Some(value) = value.as_f64() {
            let high = highs.entry(name.as_str()).or_insert(value);
            *high = value.max(*high);
        }
    }

    highs
}

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::boards::Boards;
use crate::models::Sample;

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
    pub(super) fn length_ms(self) -> i64 {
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

pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards {
        devices,
        device,
        now_ms,
        ..
    } = Boards::choose(selection.device.as_deref()).await?;
    let from_ms = now_ms - selection.range.length_ms();

    Ok(inertia::render(
        "Dashboard",
        props! {
            devices,
            device,
            range => selection.range,
            now_ms,
            from_ms,
            latest => latest_reading(device.as_deref()).await?,
            readings => readings_between(device.as_deref(), from_ms, now_ms).await?,
        },
    ))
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
pub(super) async fn readings_between(device: Option<&str>, from_ms: i64, to_ms: i64) -> laravel::Result<Vec<Value>> {
    let part_ms = (to_ms - from_ms) / READINGS_SHOWN;

    db::query!(
        "SELECT reading FROM samples WHERE id IN (
            SELECT MAX(id) FROM samples
            WHERE device = {device} AND utc_ms BETWEEN {from_ms} AND {to_ms}
            GROUP BY utc_ms - utc_ms % {part_ms}
        ) ORDER BY utc_ms"
    )
    .select_as::<Value>()
    .await
}

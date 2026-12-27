use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use super::boards::{Boards, Selection};
use super::dashboard::latest_reading;
use super::overview::latest_status;
use crate::models::Event;
use crate::readiness::Readiness;

const EVENTS_SHOWN: u64 = 20;

pub async fn show(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards {
        devices,
        device,
        now_ms,
        ..
    } = Boards::choose(selection.device.as_deref()).await?;
    let status = latest_status(device.as_deref()).await?;
    let latest = latest_reading(device.as_deref()).await?;

    Ok(inertia::render(
        "Readiness",
        props! {
            devices,
            readiness => Readiness::judge(status.as_ref(), latest.as_ref(), now_ms),
            events => latest_events(device.as_deref()).await?,
            device,
            now_ms,
            status,
            latest,
        },
    ))
}

async fn latest_events(device: Option<&str>) -> laravel::Result<Vec<Event>> {
    Event::query()
        .filter(Event::device.eq(device.unwrap_or_default()))
        .order_by(Event::utc_ms.desc())
        .order_by(Event::id.desc())
        .limit(EVENTS_SHOWN)
        .get()
        .await
}

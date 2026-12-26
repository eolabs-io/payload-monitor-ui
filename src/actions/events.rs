use std::collections::HashMap;

use laravel::db::{self, values};
use serde_json::Value;

use crate::messages::Upload;
use crate::models::{Event, EventKind};
use crate::readiness::{LIMITS, Limit, Source};

/// Logs each time that a value in the upload crossed its limit. An upload that arrives twice changes nothing the second
/// time, because only what came after the last crossing can be a new one.
pub async fn note_crossings(upload: &Upload, now_ms: i64) -> laravel::Result<()> {
    let mut last = last_crossings(&upload.device).await?;
    let mut samples: Vec<_> = upload.samples.iter().collect();
    samples.sort_by_key(|sample| sample.utc_ms);

    for limit in &LIMITS {
        let last = last.remove(limit.subject);
        let crossings = match limit.source {
            Source::Reading(_) => crossings(limit, last, samples.iter().map(|sample| (sample.utc_ms, &sample.json))),
            Source::Status => crossings(limit, last, [(now_ms, &upload.status)].into_iter()),
        };
        for (utc_ms, kind, value) in crossings {
            log(&upload.device, utc_ms, limit.subject, kind, value).await?;
        }
    }
    Ok(())
}

pub async fn note_restart(upload: &Upload, now_ms: i64) -> laravel::Result<()> {
    let causes = upload.status["reset_causes"].as_f64();
    log(&upload.device, now_ms, "boot", EventKind::Restarted, causes).await
}

/// A value starts within its limit, unless its last crossing says otherwise.
fn crossings<'a>(
    limit: &Limit,
    last: Option<Event>,
    data: impl Iterator<Item = (i64, &'a Value)>,
) -> Vec<(i64, EventKind, Option<f64>)> {
    let since_ms = last.as_ref().map_or(i64::MIN, |last| last.utc_ms);
    let mut before = last.map_or(EventKind::Within, |last| last.kind);
    let mut crossings = Vec::new();

    for (utc_ms, data) in data.filter(|(utc_ms, _)| *utc_ms > since_ms) {
        let judged = limit.judge(Some(data));
        let kind = EventKind::from(judged.state);
        if kind != before {
            crossings.push((utc_ms, kind, judged.value));
            before = kind;
        }
    }
    crossings
}

/// The last event about each subject.
async fn last_crossings(device: &str) -> laravel::Result<HashMap<String, Event>> {
    let last = Event::query()
        .filter(Event::device.eq(device))
        .group_by([Event::subject])
        .select_column(Event::id.max());
    let events = Event::query().filter(Event::id.is_in(last)).get().await?;

    Ok(events.into_iter().map(|event| (event.subject.clone(), event)).collect())
}

async fn log(device: &str, utc_ms: i64, subject: &str, kind: EventKind, value: Option<f64>) -> laravel::Result<()> {
    db::table("events")
        .insert(values! { device: device, utc_ms: utc_ms, subject: subject, kind: kind, value: value })
        .await?;
    Ok(())
}

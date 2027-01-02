use laravel::prelude::*;
use serde_json::{Value, json};

use super::Listing;
use crate::actions::uploads;
use crate::messages::Upload;
use crate::models::Sample;
use crate::motion::Motion;

const DEFAULT_LIMIT: u64 = 100;

pub async fn index(Query(listing): Query<Listing>) -> laravel::Result<Json<Value>> {
    let samples = Sample::query()
        .order_by(Sample::utc_ms.desc())
        .order_by(Sample::id.desc())
        .limit(listing.limit_or(DEFAULT_LIMIT)?)
        .get()
        .await?;
    let readings: Vec<_> = samples.into_iter().map(|sample| sample.reading).collect();

    Ok(Json(json!({ "samples": readings })))
}

pub async fn store(motion: Inject<Motion>, request: Request) -> laravel::Result<Json<Value>> {
    let upload = Upload::parse(request.content().or_abort(400)?)?;
    let commands = uploads::save(&upload).await?;
    let commands: Vec<_> = commands.iter().map(|command| command.for_board()).collect();

    Ok(Json(json!({
        "saved": upload.samples.len(),
        "commands": commands,
        "watched": motion.is_watched(&upload.device),
    })))
}

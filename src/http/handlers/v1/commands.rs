use laravel::prelude::*;
use serde_json::{Value, json};

use super::Listing;
use crate::actions::firmware;
use crate::messages::parse_command;
use crate::models::Command;

const DEFAULT_LIMIT: u64 = 20;

pub async fn index(Query(listing): Query<Listing>) -> laravel::Result<Json<Value>> {
    let commands = Command::query()
        .order_by(Command::id.desc())
        .limit(listing.limit_or(DEFAULT_LIMIT)?)
        .get()
        .await?;
    let commands: Vec<_> = commands.iter().map(|command| command.for_listing()).collect();

    Ok(Json(json!({ "commands": commands })))
}

pub async fn store(request: Request) -> laravel::Result<Json<Value>> {
    let (device, mut actions, update_to) = parse_command(request.content().or_abort(400)?)?;
    if let Some(version) = update_to {
        actions.update_firmware = Some(firmware::find_for(&device, version).await??);
    }
    let command = Command::queue(&device, actions).await?;

    Ok(Json(json!({ "id": command.command_id })))
}

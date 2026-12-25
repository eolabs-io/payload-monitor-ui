use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::Value;

use super::boards::{Boards, Selection};
use crate::messages::{Actions, Settings};
use crate::models::{Command, Device};

const COMMANDS_SHOWN: u64 = 10;

#[laravel::input]
#[validate(authenticated)]
pub struct NewCommand {
    #[validate(min_value(1), max_value(3600))]
    set_sample_interval_s: Option<u16>,
    #[validate(min_value(1), max_value(3600))]
    set_send_interval_s: Option<u16>,
    #[serde(default)]
    sample_now: bool,
}

pub async fn index(Query(selection): Query<Selection>) -> laravel::Result<Page> {
    let Boards {
        devices,
        device,
        now_ms,
    } = Boards::choose(selection.device.as_deref()).await?;

    Ok(inertia::render(
        "Commands",
        props! {
            devices,
            device,
            now_ms,
            commands => latest_commands(device.as_deref()).await?,
        },
    ))
}

pub async fn store(device: Device, Valid(form): Valid<NewCommand>) -> laravel::Result<Redirect> {
    let actions = Actions {
        settings: Settings {
            set_sample_interval_s: form.set_sample_interval_s,
            set_send_interval_s: form.set_send_interval_s,
        },
        sample_now: form.sample_now,
    };
    if actions == Actions::default() {
        invalid!(sample_now => "Choose at least one thing to do.");
    }
    Command::queue(&device.name, actions).await?;
    inertia::flash(
        "toast",
        format!("Queued. {} collects it the next time it sends.", device.name),
    )?;

    Ok(Redirect::back())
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

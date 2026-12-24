use laravel::inertia;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::messages::{Actions, Settings};
use crate::models::{Command, Device};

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

    Ok(Redirect::to(format!("/?device={}", device.name)))
}

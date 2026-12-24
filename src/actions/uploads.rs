use laravel::db::{self, values};

use crate::messages::{Actions, Settings, Upload};
use crate::models::{Command, CommandStatus, Device};

/// The board remembers this many commands per reply.
const MAX_COMMANDS_PER_REPLY: u64 = 8;

/// Saves an upload, all or nothing, and returns the commands the board should carry out. Sending the same upload twice
/// changes nothing the second time.
pub async fn save(upload: &Upload) -> laravel::Result<Vec<Command>> {
    db::transaction(async |_| {
        save_samples(upload).await?;
        settle_commands(&upload.device, &upload.done, CommandStatus::Done).await?;
        settle_commands(&upload.device, &upload.rejected, CommandStatus::Rejected).await?;
        note_boot(&upload.device, &upload.boot).await?;

        waiting_commands(&upload.device).await
    })
    .await
}

async fn save_samples(upload: &Upload) -> laravel::Result<()> {
    let rows: Vec<_> = upload
        .samples
        .iter()
        .map(|sample| {
            values! {
                sample_id: &sample.id,
                device: &upload.device,
                utc_ms: sample.utc_ms,
                reading: &sample.json,
            }
        })
        .collect();
    if !rows.is_empty() {
        db::table("samples").insert_or_ignore(rows).await?;
    }
    Ok(())
}

/// Records the board's answers. The first answer to a command is final.
async fn settle_commands(device: &str, ids: &[String], status: CommandStatus) -> laravel::Result<()> {
    for id in ids {
        Command::query()
            .filter(Command::command_id.eq(id))
            .filter(Command::device.eq(device))
            .filter(Command::status.eq(CommandStatus::Waiting))
            .update_values(values! { status: status })
            .await?;
    }
    Ok(())
}

/// A board that lost power lost its settings, so queue them again.
async fn note_boot(device: &str, boot: &str) -> laravel::Result<()> {
    let known = Device::query().filter(Device::name.eq(device)).first().await?;
    db::table("devices")
        .upsert(
            values! { name: device, boot: boot, last_seen_at: laravel::now() },
            ["name"],
            ["boot", "last_seen_at"],
        )
        .await?;

    if known.is_some_and(|known| known.boot != boot) {
        restore_settings(device).await?;
    }
    Ok(())
}

async fn restore_settings(device: &str) -> laravel::Result<()> {
    let commands = Command::query()
        .filter(Command::device.eq(device))
        .filter(Command::status.ne(CommandStatus::Rejected))
        .order_by(Command::id.asc())
        .get()
        .await?;
    let wanted = latest_settings(commands.iter());
    let waiting = latest_settings(
        commands
            .iter()
            .filter(|command| command.status == CommandStatus::Waiting),
    );

    if wanted != waiting {
        Command::queue(
            device,
            Actions {
                settings: wanted,
                sample_now: false,
            },
        )
        .await?;
    }
    Ok(())
}

fn latest_settings<'a>(commands: impl Iterator<Item = &'a Command>) -> Settings {
    commands.fold(Settings::default(), |settings, command| {
        settings.updated_by(command.actions.settings)
    })
}

async fn waiting_commands(device: &str) -> laravel::Result<Vec<Command>> {
    Command::query()
        .filter(Command::device.eq(device))
        .filter(Command::status.eq(CommandStatus::Waiting))
        .order_by(Command::id.asc())
        .limit(MAX_COMMANDS_PER_REPLY)
        .get()
        .await
}

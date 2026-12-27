use laravel::db::{self, values};

use super::{events, firmware};
use crate::messages::{Actions, Upload};
use crate::models::{Command, CommandStatus, Device};
use crate::updates;

/// The board remembers this many commands per reply.
const MAX_COMMANDS_PER_REPLY: u64 = 8;

/// Saves an upload, all or nothing, and returns the commands the board should carry out. Sending the same upload twice
/// changes nothing the second time.
pub async fn save(upload: &Upload) -> laravel::Result<Vec<Command>> {
    let now_ms = laravel::now().timestamp().as_millisecond();
    db::transaction(async |_| {
        let known = Device::query().filter(Device::name.eq(&upload.device)).first().await?;
        let restarted = known.is_some_and(|known| known.boot != upload.boot);

        save_samples(upload).await?;
        firmware::judge_update(upload, restarted).await?;
        settle_commands(&upload.device, &upload.done, CommandStatus::Done).await?;
        settle_commands(&upload.device, &upload.rejected, CommandStatus::Rejected).await?;
        note_board(upload, restarted, now_ms).await?;
        events::note_crossings(upload, now_ms).await?;
        updates::announce(&upload.device).await?;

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
        let waiting = Command::query()
            .filter(Command::command_id.eq(id))
            .filter(Command::device.eq(device))
            .filter(Command::status.eq(CommandStatus::Waiting))
            .first()
            .await?;
        let Some(command) = waiting else {
            continue;
        };
        let status = match status {
            CommandStatus::Done if command.actions.update_firmware.is_some() => CommandStatus::Updating,
            status => status,
        };
        Command::query()
            .filter(Command::id.eq(command.id))
            .update_values(values! { status: status })
            .await?;
    }
    Ok(())
}

/// Keeps the board's status. One that lost power lost its settings, so queue them again.
async fn note_board(upload: &Upload, restarted: bool, now_ms: i64) -> laravel::Result<()> {
    let Upload {
        device,
        boot,
        status,
        firmware,
        ..
    } = upload;
    db::table("devices")
        .upsert(
            values! { name: device, boot: boot, status: status, firmware: firmware, last_seen_at: laravel::now() },
            ["name"],
            ["boot", "status", "firmware", "last_seen_at"],
        )
        .await?;

    if restarted {
        restore_settings(device).await?;
        events::note_restart(upload, now_ms).await?;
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
    let wanted = Command::latest_settings(commands.iter());
    let waiting = Command::latest_settings(
        commands
            .iter()
            .filter(|command| command.status == CommandStatus::Waiting),
    );

    if wanted != waiting {
        Command::queue(
            device,
            Actions {
                settings: wanted,
                ..Actions::default()
            },
        )
        .await?;
    }
    Ok(())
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

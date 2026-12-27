use laravel::db::{self, col, values};

use crate::firmware::{self, FirmwareRelease, FirmwareStatus, MAX_FILE_BYTES, Outcome, Version};
use crate::messages::{Refused, Upload};
use crate::models::{Command, CommandStatus, Device};

/// Keeps a file for boards to download. A version always means the same file, so a changed one needs a new version.
pub async fn release(file: &[u8]) -> laravel::Result<FirmwareRelease> {
    let version = Version::of_file(file).ok_or_else(|| Refused::new("this is not the firmware's update.bin"))?;
    if file.len() > MAX_FILE_BYTES {
        return Err(Refused::new(format!("firmware has at most {MAX_FILE_BYTES} bytes")).into());
    }
    let size = i64::try_from(file.len())?;

    db::table("releases")
        .insert_or_ignore(values! { version: version.to_string(), size: size, file: file, created_at: laravel::now() })
        .await?;
    if download(version).await?.as_deref() != Some(file) {
        laravel::abort!(409, "there is another file with version {version}; raise the version");
    }
    Ok(FirmwareRelease { version, size })
}

pub async fn download(version: Version) -> laravel::Result<Option<Vec<u8>>> {
    db::table("releases")
        .filter(col("version").eq(version.to_string()))
        .value("file")
        .await
}

/// The versions that a board could update to, newest first.
pub async fn newer_than(running: Option<&FirmwareStatus>) -> laravel::Result<Vec<Version>> {
    let Some(running) = running else {
        return Ok(Vec::new());
    };
    let versions: Vec<String> = db::table("releases").pluck("version").await?;
    let mut versions = versions
        .iter()
        .map(|version| version.parse())
        .collect::<Result<Vec<Version>, _>>()?;
    versions.retain(|version| *version > running.version);
    versions.sort_by(|a, b| b.cmp(a));

    Ok(versions)
}

/// The release for an update of a board, or why the board cannot have it.
pub async fn find_for(device: &str, version: Version) -> laravel::Result<Result<FirmwareRelease, Refused>> {
    let size = db::table("releases")
        .filter(col("version").eq(version.to_string()))
        .value("size")
        .await?;
    let Some(size) = size else {
        return Ok(Err(Refused::new(format!("there is no firmware {version}"))));
    };
    let board = Device::query().filter(Device::name.eq(device)).first().await?;
    let Some(running) = board.and_then(|board| board.firmware) else {
        return Ok(Err(Refused::new(format!(
            "{device} has not said which firmware it runs"
        ))));
    };
    if version <= running.version {
        return Ok(Err(Refused::new(format!("{device} already runs {}", running.version))));
    }
    if Command::has_open_update(device).await? {
        return Ok(Err(Refused::new(format!("{device} already has an update to finish"))));
    }

    Ok(Ok(FirmwareRelease { version, size }))
}

/// Notes how a board's update went, once that is known. It is never tried again by itself.
pub async fn judge_update(upload: &Upload, restarted: bool) -> laravel::Result<()> {
    let Some(command) = Command::updating(&upload.device).await? else {
        return Ok(());
    };
    // Until it hears that its answer arrived, the board has not begun, and may still report an earlier failure...
    if upload.done.contains(&command.command_id) {
        return Ok(());
    }
    let outcome = command
        .actions
        .update_firmware
        .and_then(|wanted| firmware::outcome(wanted.version, upload.firmware.as_ref(), restarted));
    let (status, problem) = match outcome {
        None => return Ok(()),
        Some(Outcome::Installed) => (CommandStatus::Installed, None),
        Some(Outcome::Failed(problem)) => (CommandStatus::Failed, Some(problem)),
    };

    Command::query()
        .filter(Command::id.eq(command.id))
        .update_values(values! { status: status, problem: problem })
        .await?;
    Ok(())
}

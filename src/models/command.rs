use laravel::model::{create, model};
use laravel::prelude::*;
use laravel::str;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::messages::{Actions, Settings};
use crate::updates;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum CommandStatus {
    Waiting,
    Done,
    Rejected,
    /// Only for an update, which goes on after the board has accepted it. It ends as one of the two below.
    Updating,
    Installed,
    Failed,
}

#[model]
pub struct Command {
    pub id: i64,
    pub command_id: String,
    pub device: String,
    pub actions: Actions,
    pub status: CommandStatus,
    /// Why the update failed.
    pub problem: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Command {
    pub async fn queue(device: &str, actions: Actions) -> laravel::Result<Self> {
        // Random, so a new database never reuses an id that a board remembers...
        let command_id = format!("cmd-{}", str::random(24));

        let command = create!(Command {
            command_id,
            device,
            actions,
            status: CommandStatus::Waiting
        })
        .await?;
        updates::announce(device).await?;

        Ok(command)
    }

    /// The newest value of each setting among commands, which must be oldest first.
    pub fn latest_settings<'a>(commands: impl Iterator<Item = &'a Self>) -> Settings {
        commands.fold(Settings::default(), |settings, command| {
            settings.updated_by(command.actions.settings)
        })
    }

    /// The settings that a board has been sent but not answered for.
    pub async fn waiting_settings(device: &str) -> laravel::Result<Settings> {
        let waiting = Self::query()
            .filter(Self::device.eq(device))
            .filter(Self::status.eq(CommandStatus::Waiting))
            .order_by(Self::id.asc())
            .get()
            .await?;

        Ok(Self::latest_settings(waiting.iter()))
    }

    /// The update that a board has accepted but not finished.
    pub async fn updating(device: &str) -> laravel::Result<Option<Self>> {
        Self::query()
            .filter(Self::device.eq(device))
            .filter(Self::status.eq(CommandStatus::Updating))
            .first()
            .await
    }

    pub async fn has_open_update(device: &str) -> laravel::Result<bool> {
        let open = Self::query()
            .filter(Self::device.eq(device))
            .filter(Self::status.is_in([CommandStatus::Waiting, CommandStatus::Updating]))
            .get()
            .await?;

        Ok(open.iter().any(|command| command.actions.update_firmware.is_some()))
    }

    /// The command as a board receives it.
    pub fn for_board(&self) -> Value {
        merge(json!({ "id": self.command_id }), &self.actions)
    }

    /// The command as `GET /v1/commands` lists it.
    pub fn for_listing(&self) -> Value {
        let mut command = json!({ "id": self.command_id, "device": self.device, "status": self.status });
        if let Some(problem) = &self.problem {
            command["problem"] = json!(problem);
        }
        merge(command, &self.actions)
    }
}

fn merge(mut command: Value, actions: &Actions) -> Value {
    if let Value::Object(actions) = json!(actions) {
        for (name, value) in actions {
            command[name] = value;
        }
    }
    command
}

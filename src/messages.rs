//! The messages that boards and scripts send, as the firmware's `docs/api.md` describes them. Everything is checked
//! here, once, so the rest of the application can trust it.

use laravel::db;
use laravel::errors::Status;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::firmware::{FirmwareRelease, FirmwareStatus, Version};

const MAX_INTERVAL_S: u16 = 3600;
const MAX_SAMPLES: usize = 100;
const MAX_PROBLEM_LENGTH: usize = 200;
/// JSON has no infinity, but arithmetic on a number this large could reach it.
const TOO_LARGE: f64 = 1e300;

#[derive(Debug, PartialEq, thiserror::Error, Status)]
#[error("{0}")]
#[status(400)]
pub struct Refused(String);

impl Refused {
    pub fn new(reason: impl Into<String>) -> Self {
        Self(reason.into())
    }
}

type Checked<T> = Result<T, Refused>;

fn require(condition: bool, reason: impl Into<String>) -> Checked<()> {
    if condition { Ok(()) } else { Err(Refused(reason.into())) }
}

/// What a board sends: its readings, and its answers to earlier commands.
#[derive(Debug)]
pub struct Upload {
    pub device: String,
    pub boot: String,
    /// Boards with the first firmware do not say.
    pub firmware: Option<FirmwareStatus>,
    /// The state of the whole board, kept exactly as it sent it.
    pub status: Value,
    pub samples: Vec<Reading>,
    pub done: Vec<String>,
    pub rejected: Vec<String>,
}

/// One round of readings, kept exactly as the board sent it.
#[derive(Debug)]
pub struct Reading {
    pub id: String,
    pub utc_ms: i64,
    pub json: Value,
}

impl Upload {
    pub fn parse(body: &[u8]) -> Checked<Self> {
        let message = parse_object(body)?;
        let device = parse_device(&message)?;
        let boot = parse_boot(&message)?;
        let id_prefix = format!("{device}-{boot}-");

        Ok(Self {
            firmware: parse_firmware(&message)?,
            status: parse_status(&message)?,
            samples: parse_samples(&message, &id_prefix)?,
            done: parse_command_ids(&message, "done")?,
            rejected: parse_command_ids(&message, "rejected")?,
            device,
            boot,
        })
    }
}

/// How a board moves at this moment: its name, and the readings by theirs.
pub fn parse_motion(body: &[u8]) -> Checked<(String, Value)> {
    let mut message = parse_object(body)?;
    let device = parse_device(&message)?;
    message.shift_remove("device");
    for (name, value) in &message {
        require(is_measurement(value), format!("{name} must be a number or null"))?;
    }

    Ok((device, Value::Object(message)))
}

fn parse_object(body: &[u8]) -> Checked<Map<String, Value>> {
    match serde_json::from_slice(body) {
        Ok(Value::Object(object)) => Ok(object),
        Ok(_) => Err(Refused("the body must be a JSON object".into())),
        Err(_) => Err(Refused("the body is not valid JSON".into())),
    }
}

fn parse_device(message: &Map<String, Value>) -> Checked<String> {
    message
        .get("device")
        .and_then(Value::as_str)
        .filter(|device| (1..=16).contains(&device.len()) && device.bytes().all(|byte| byte.is_ascii_alphanumeric()))
        .map(str::to_owned)
        .ok_or_else(|| Refused("device must be 1 to 16 letters or digits".into()))
}

fn parse_boot(message: &Map<String, Value>) -> Checked<String> {
    message
        .get("boot")
        .and_then(Value::as_str)
        .filter(|boot| boot.len() == 8 && boot.bytes().all(|byte| matches!(byte, b'0'..=b'9' | b'a'..=b'f')))
        .map(str::to_owned)
        .ok_or_else(|| Refused("boot must be 8 hex digits".into()))
}

fn parse_firmware(message: &Map<String, Value>) -> Checked<Option<FirmwareStatus>> {
    message
        .get("firmware")
        .map(|firmware| {
            FirmwareStatus::deserialize(firmware)
                .ok()
                .filter(|firmware| {
                    firmware
                        .problem
                        .as_ref()
                        .is_none_or(|text| text.len() <= MAX_PROBLEM_LENGTH)
                })
                .ok_or_else(|| Refused("firmware must have a version, on_trial and a problem or null".into()))
        })
        .transpose()
}

fn parse_status(message: &Map<String, Value>) -> Checked<Value> {
    let status = message.get("status").unwrap_or(&Value::Null);
    let fields = status
        .as_object()
        .ok_or_else(|| Refused("status must be an object".into()))?;
    let send_interval_s = fields.get("send_interval_s").unwrap_or(&Value::Null);
    require(
        parse_interval(send_interval_s).is_some(),
        format!("send_interval_s must be 1 to {MAX_INTERVAL_S}"),
    )?;
    for name in ["state", "problems", "network"] {
        require(fields.contains_key(name), format!("status must have {name}"))?;
    }
    for (name, value) in fields {
        require(
            is_status_field(name, value),
            format!("the value of {name} in status is not allowed"),
        )?;
    }

    Ok(status.clone())
}

fn is_status_field(name: &str, value: &Value) -> bool {
    match name {
        "state" => is_one_of(value, &["ok", "degraded"]),
        "problems" => value.as_array().is_some_and(|names| names.iter().all(Value::is_string)),
        "network" => is_one_of(value, &["none", "wired", "wifi"]),
        // These two are for the server to fill in...
        "device" | "seen_utc_ms" => false,
        _ => is_measurement(value),
    }
}

fn is_one_of(value: &Value, allowed: &[&str]) -> bool {
    value.as_str().is_some_and(|text| allowed.contains(&text))
}

fn parse_samples(message: &Map<String, Value>, id_prefix: &str) -> Checked<Vec<Reading>> {
    message
        .get("samples")
        .and_then(Value::as_array)
        .filter(|samples| samples.len() <= MAX_SAMPLES)
        .ok_or_else(|| Refused(format!("samples must be a list of at most {MAX_SAMPLES}")))?
        .iter()
        .map(|sample| parse_sample(sample, id_prefix))
        .collect()
}

fn parse_sample(sample: &Value, id_prefix: &str) -> Checked<Reading> {
    let fields = sample
        .as_object()
        .ok_or_else(|| Refused("each sample must be an object".into()))?;
    let id = fields
        .get("id")
        .and_then(Value::as_str)
        .filter(|id| id.strip_prefix(id_prefix).is_some_and(is_counter))
        .ok_or_else(|| Refused("a sample id must be device-boot-number".into()))?;
    let utc_ms = fields
        .get("utc_ms")
        .and_then(Value::as_i64)
        .filter(|utc_ms| *utc_ms >= 0)
        .ok_or_else(|| Refused("utc_ms must be a whole number".into()))?;
    for (name, value) in fields {
        require(
            name == "id" || is_measurement(value),
            format!("{name} must be a number or null"),
        )?;
    }

    Ok(Reading {
        id: id.to_owned(),
        utc_ms,
        json: sample.clone(),
    })
}

fn is_counter(text: &str) -> bool {
    (1..=10).contains(&text.len()) && text.bytes().all(|byte| byte.is_ascii_digit())
}

fn is_measurement(value: &Value) -> bool {
    value.is_null() || value.as_f64().is_some_and(|number| number.abs() < TOO_LARGE)
}

fn parse_command_ids(message: &Map<String, Value>, name: &str) -> Checked<Vec<String>> {
    message
        .get(name)
        .and_then(Value::as_array)
        .and_then(|ids| ids.iter().map(|id| id.as_str().map(str::to_owned)).collect())
        .ok_or_else(|| Refused(format!("{name} must be a list of command ids")))
}

/// What one command asks a board to do.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, db::Json)]
pub struct Actions {
    #[serde(flatten)]
    pub settings: Settings,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub sample_now: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub update_firmware: Option<FirmwareRelease>,
}

/// What a board forgets when it loses power.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Settings {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub set_sample_interval_s: Option<u16>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub set_send_interval_s: Option<u16>,
}

impl Settings {
    /// These settings with any newer ones on top.
    pub fn updated_by(self, newer: Self) -> Self {
        Self {
            set_sample_interval_s: newer.set_sample_interval_s.or(self.set_sample_interval_s),
            set_send_interval_s: newer.set_send_interval_s.or(self.set_send_interval_s),
        }
    }
}

/// A command from a script: which board, what it should do, and the firmware it should update to.
pub fn parse_command(body: &[u8]) -> Checked<(String, Actions, Option<Version>)> {
    let message = parse_object(body)?;
    let device = parse_device(&message)?;
    let mut actions = Actions::default();
    let mut update_to = None;

    for (name, value) in message.iter().filter(|(name, _)| *name != "device") {
        let accepted = if name == "update_firmware" {
            update_to = Version::deserialize(value).ok();
            update_to.is_some()
        } else {
            set_action(&mut actions, name, value)
        };
        require(accepted, format!("{name} is unknown or its value is not allowed"))?;
    }
    require(
        actions != Actions::default() || update_to.is_some(),
        "the command has no action",
    )?;

    Ok((device, actions, update_to))
}

fn set_action(actions: &mut Actions, name: &str, value: &Value) -> bool {
    match name {
        "set_sample_interval_s" => set_interval(&mut actions.settings.set_sample_interval_s, value),
        "set_send_interval_s" => set_interval(&mut actions.settings.set_send_interval_s, value),
        "sample_now" => {
            actions.sample_now = value == &Value::Bool(true);
            actions.sample_now
        }
        _ => false,
    }
}

fn set_interval(interval_s: &mut Option<u16>, value: &Value) -> bool {
    *interval_s = parse_interval(value);
    interval_s.is_some()
}

fn parse_interval(value: &Value) -> Option<u16> {
    value
        .as_u64()
        .and_then(|seconds| u16::try_from(seconds).ok())
        .filter(|seconds| (1..=MAX_INTERVAL_S).contains(seconds))
}

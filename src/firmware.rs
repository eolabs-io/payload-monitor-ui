//! The boards' firmware: its versions, and how a board's update to one is going. The firmware's `docs/api.md` describes
//! both.

use std::fmt;
use std::str::FromStr;

use laravel::db;
use serde::{Deserialize, Serialize};

/// The room for firmware in a board's flash.
pub const MAX_FILE_BYTES: usize = 0x1F_F000;

const MAGIC: [u8; 4] = [0x3d, 0xb8, 0xf3, 0x96];

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(try_from = "String", into = "String")]
pub struct Version {
    major: u8,
    minor: u8,
    revision: u16,
}

#[derive(Debug, thiserror::Error)]
#[error("a version is three numbers, such as 1.2.3")]
pub struct NotAVersion;

impl Version {
    /// The version in a file that the firmware's build made, or `None` if it is something else. Only the board checks
    /// the signature.
    pub fn of_file(file: &[u8]) -> Option<Self> {
        let header = file.first_chunk::<24>().filter(|header| header.starts_with(&MAGIC))?;

        Some(Self {
            major: header[20],
            minor: header[21],
            revision: u16::from_le_bytes([header[22], header[23]]),
        })
    }
}

impl fmt::Display for Version {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}.{}.{}", self.major, self.minor, self.revision)
    }
}

impl FromStr for Version {
    type Err = NotAVersion;

    fn from_str(text: &str) -> Result<Self, NotAVersion> {
        let parse = || {
            let mut numbers = text.splitn(3, '.');
            Some(Self {
                major: numbers.next()?.parse().ok()?,
                minor: numbers.next()?.parse().ok()?,
                revision: numbers.next()?.parse().ok()?,
            })
        };
        // Each version has one spelling, so 01.2.3 is none.
        parse().filter(|version| version.to_string() == text).ok_or(NotAVersion)
    }
}

impl TryFrom<String> for Version {
    type Error = NotAVersion;

    fn try_from(text: String) -> Result<Self, NotAVersion> {
        text.parse()
    }
}

impl From<Version> for String {
    fn from(version: Version) -> Self {
        version.to_string()
    }
}

/// What a board needs to know to download firmware.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct FirmwareRelease {
    pub version: Version,
    /// In bytes.
    pub size: i64,
}

/// What a board says that it runs.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, db::Json)]
pub struct FirmwareStatus {
    pub version: Version,
    /// The board goes back to the firmware before, unless this one reaches the server.
    pub on_trial: bool,
    /// Why the last update failed, until the board restarts.
    pub problem: Option<String>,
}

#[derive(Debug, PartialEq)]
pub enum Outcome {
    Installed,
    Failed(String),
}

/// How an update to `wanted` ended, or `None` while it goes on.
pub fn outcome(wanted: Version, now: Option<&FirmwareStatus>, restarted: bool) -> Option<Outcome> {
    match now {
        Some(now) if now.version == wanted => (!now.on_trial).then_some(Outcome::Installed),
        Some(FirmwareStatus {
            problem: Some(problem), ..
        }) => Some(Outcome::Failed(problem.clone())),
        _ if !restarted => None,
        Some(now) => Some(Outcome::Failed(format!(
            "the board restarted with firmware {}",
            now.version
        ))),
        None => Some(Outcome::Failed("the board restarted with older firmware".into())),
    }
}

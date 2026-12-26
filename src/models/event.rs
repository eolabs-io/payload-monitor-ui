use laravel::model::model;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

use crate::readiness::State;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum EventKind {
    Outside,
    Missing,
    Within,
    Restarted,
}

impl From<State> for EventKind {
    fn from(state: State) -> Self {
        match state {
            State::Within => Self::Within,
            State::Outside => Self::Outside,
            State::Missing => Self::Missing,
        }
    }
}

/// Something that happened to a board: a value crossed its limit, or the board restarted.
#[model]
pub struct Event {
    pub id: i64,
    pub device: String,
    pub utc_ms: i64,
    /// The limit's subject, or `boot`.
    pub subject: String,
    pub kind: EventKind,
    /// The value that crossed the limit, or the causes of the restart.
    pub value: Option<f64>,
}

//! Whether a board is ready for launch, and what stands in the way. Anything that is not known counts as not ready.

use serde::Serialize;
use serde_json::Value;

/// Readings are too old once a board has missed this many...
const MISSED_READINGS: i64 = 3;
/// ...but never sooner than this, however often it takes them.
const MIN_AGE_S: i64 = 30;

/// What a value must stay within, ends included.
#[derive(Serialize)]
pub struct Limit {
    /// The tag of the instrument, or the name of the value in the board's status.
    pub subject: &'static str,
    title: &'static str,
    unit: &'static str,
    decimals: u8,
    low: Option<f64>,
    high: Option<f64>,
    #[serde(skip)]
    pub source: Source,
}

pub enum Source {
    /// A reading, or the directions of one, which are judged by their total.
    Reading(&'static [&'static str]),
    /// The board's status, under the name of the subject.
    Status,
}

const fn limit(subject: &'static str, title: &'static str, unit: &'static str, source: Source) -> Limit {
    Limit {
        subject,
        title,
        unit,
        decimals: 0,
        low: None,
        high: None,
        source,
    }
}

/// Examples: nobody has set limits for a real payload yet. The README says where each comes from.
pub static LIMITS: [Limit; 10] = [
    Limit {
        low: Some(0.0),
        high: Some(60.0),
        decimals: 1,
        ..limit("TT-101", "Board temperature", "°C", Source::Reading(&["TT-101_degC"]))
    },
    Limit {
        low: Some(10.0),
        high: Some(35.0),
        decimals: 1,
        ..limit("TT-102", "Air temperature", "°C", Source::Reading(&["TT-102_degC"]))
    },
    Limit {
        low: Some(0.95),
        high: Some(1.05),
        decimals: 3,
        ..limit("PT-103", "Air pressure", "bar", Source::Reading(&["PT-103_bar"]))
    },
    Limit {
        high: Some(60.0),
        decimals: 1,
        ..limit("MT-104", "Humidity", "%RH", Source::Reading(&["MT-104_%RH"]))
    },
    Limit {
        low: Some(9.5),
        high: Some(10.1),
        decimals: 2,
        ..limit(
            "VT-105",
            "Acceleration, at rest",
            "m/s²",
            Source::Reading(&["VT-105X_m/s2", "VT-105Y_m/s2", "VT-105Z_m/s2"]),
        )
    },
    Limit {
        high: Some(1.0),
        decimals: 2,
        ..limit(
            "ST-106",
            "Rotation, at rest",
            "deg/s",
            Source::Reading(&["ST-106X_deg/s", "ST-106Y_deg/s", "ST-106Z_deg/s"]),
        )
    },
    Limit {
        low: Some(3.1),
        high: Some(3.5),
        decimals: 3,
        ..limit("ET-110", "Chip voltage", "V", Source::Reading(&["ET-110_V"]))
    },
    Limit {
        high: Some(85.0),
        decimals: 1,
        ..limit("chip_degC", "Chip temperature", "°C", Source::Status)
    },
    Limit {
        low: Some(20_000.0),
        ..limit("memory_free_min_bytes", "Least free memory", "bytes", Source::Status)
    },
    Limit {
        low: Some(256.0),
        ..limit("stack_free_min_bytes", "Least free stack", "bytes", Source::Status)
    },
];

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum State {
    Within,
    Outside,
    Missing,
}

/// A value, and how it compares with its limit.
#[derive(Clone, Copy, Serialize)]
pub struct Judged {
    pub value: Option<f64>,
    pub state: State,
}

impl Limit {
    /// Judges this limit's value in a reading or a status, whichever it comes from.
    pub fn judge(&self, data: Option<&Value>) -> Judged {
        let value = data.and_then(|data| self.value_in(data));
        let state = match value {
            None => State::Missing,
            Some(value) if self.low.is_some_and(|low| value < low) => State::Outside,
            Some(value) if self.high.is_some_and(|high| value > high) => State::Outside,
            Some(_) => State::Within,
        };

        Judged { value, state }
    }

    fn value_in(&self, data: &Value) -> Option<f64> {
        match self.source {
            Source::Status => data[self.subject].as_f64(),
            Source::Reading([name]) => data[*name].as_f64(),
            Source::Reading(directions) => directions
                .iter()
                .map(|name| data[*name].as_f64())
                .try_fold(0.0, |total: f64, value| Some(total.hypot(value?))),
        }
    }
}

#[derive(Serialize)]
pub struct Readiness {
    go: bool,
    in_contact: bool,
    /// Whether the latest reading is recent enough to judge by.
    fresh: bool,
    /// The parts that the board says do not work.
    problems: Vec<String>,
    limits: Vec<JudgedLimit>,
}

#[derive(Serialize)]
struct JudgedLimit {
    #[serde(flatten)]
    limit: &'static Limit,
    #[serde(flatten)]
    judged: Judged,
}

impl Readiness {
    /// `status` is the one from `Device::status_now`, which knows whether the board is offline.
    pub fn judge(status: Option<&Value>, latest: Option<&Value>, now_ms: i64) -> Self {
        let status = status.filter(|status| status["state"] != "offline");
        let latest = status.and_then(|status| latest.filter(|latest| is_fresh(latest, status, now_ms)));
        let problems = status.map(problems_in).unwrap_or_default();
        let limits: Vec<_> = LIMITS
            .iter()
            .map(|limit| JudgedLimit {
                limit,
                judged: limit.judge(match limit.source {
                    Source::Reading(_) => latest,
                    Source::Status => status,
                }),
            })
            .collect();

        Self {
            go: latest.is_some()
                && problems.is_empty()
                && limits.iter().all(|limit| limit.judged.state == State::Within),
            in_contact: status.is_some(),
            fresh: latest.is_some(),
            problems,
            limits,
        }
    }
}

fn is_fresh(latest: &Value, status: &Value, now_ms: i64) -> bool {
    let seconds = |name: &str| status[name].as_i64().unwrap_or_default();
    let between_s = seconds("sample_interval_s") + seconds("send_interval_s");
    let longest_s = MIN_AGE_S.max(MISSED_READINGS * between_s);

    latest["utc_ms"]
        .as_i64()
        .is_some_and(|utc_ms| now_ms - utc_ms <= longest_s * 1000)
}

fn problems_in(status: &Value) -> Vec<String> {
    let problems = status["problems"].as_array().into_iter().flatten();
    problems.filter_map(Value::as_str).map(str::to_owned).collect()
}

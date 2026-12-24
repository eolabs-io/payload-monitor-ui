use laravel::model::model;
use serde_json::Value;

#[model]
pub struct Sample {
    pub id: i64,
    /// Device, boot and a counter: the board's own name for this reading.
    pub sample_id: String,
    pub device: String,
    pub utc_ms: i64,
    /// The whole reading as the board sent it.
    pub reading: Value,
}
